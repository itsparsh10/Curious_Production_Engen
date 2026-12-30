// =====================================================================================
//  V10.2 integrated story demo, SHORT (9:16): "Mina's Rule". Original story, two sisters-and-brother characters
//  plus Mom. Promise in the first line, a visible rule change (the bedroom turns into lava), a goal (the
//  checkpoint), a cost (one foot, the golden sock), a setback (a cushion sinks), a payoff (Mom) and a loop.
//  Built on the engine's BLOCK (one timeline per scene) and CAMDIR (shot sizes by story intent).
// =====================================================================================
const LONG = FORMAT === 'long';
const SZ = (s, l) => LONG ? l : s;
const A = (id, o) => ACT.make(id, Object.assign({ gesture: false, speaks: 'auto' }, o));
const G = id => CP.metrics(id, S0), LW = id => G(id).tW / 2;
const BR = SPOTS('bedroom'), CD = CAMDIR, y = BR.center[1];
const LD = i => (typeof LINES !== 'undefined' && LINES[i]) ? LINES[i].dur : 1.6;
// the geography of the room (kept for every scene): Pip on the bed at the left, Mina by the desk on the right,
// the cushion route between them, the checkpoint platform + basket at the right, Mom enters from the left
// Mina stands on the far end of the bed (furniture stays safe when the floor turns to lava); Pip on the near end
const bedX = BR.bed[0], bedY = BR.bed[1], minaX = bedX - SZ(151, 154) * U, minaY = bedY;
const pw = 180 * U, PH = .5, h0 = pw * PH, padX = [0, 1, 2].map(i => bedX + SZ(250, 300) * U + i * SZ(205, 250) * U);
const platX = padX[2] + SZ(215, 270) * U, platW = 200 * U, platH = platW * .9, basketX = platX + SZ(190, 230) * U;
const GOLD = '#FFC93C';
const MOMX0 = bedX - SZ(420, 520) * U, MOMX = bedX + SZ(400, 460) * U;
// ---------- the hop route (one plan, shared by the hop scene and the checkpoint scene) ----------
const L = LW('pip'), off = -L / 2, land = [10, -16, 18].map(v => v * U);
const hopPath = [...padX.map((x, i) => [x + land[i], y - h0]), [platX + 10 * U, y - platH]];
const hp = { path: hopPath, foot: 'l', hop: .56, h: 140 * U, contact: .45 };
const pipStart = { id: 'pip', x: bedX + 60 * U - off, y: bedY, s: S0 };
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
const pads = (l, lit) => padX.map((x, i) => { const d = l === null ? 0 : sinkPad(i, l), press = clamp(d / (h0 * .38));
  return { id: 'pad' + i, story: true, rimCol: lit ? '#2E8C93' : undefined, draw: (ctx,w)=>{ctx.save();if(i===2 && l!==null){ctx.globalAlpha*=1-collapse(l);ctx.scale(1,1-collapse(l)*.9)} PROP.pillow({ col: ['#FFF6E0', '#FFB3CF', '#BDE7FF'][i], pattern: i % 2 ? 'stripe' : 'dots', press, h: PH, dent: land[i] / (pw * .5) })(ctx,w);ctx.restore()}, w: pw, at: [x, y + (i === 2 && l !== null && l > HP.contacts[3][0] ? 20 * U * smooth(clamp((l - HP.contacts[3][0]) / .55)) : 0)] }; });
const plat = (safe) => ({ id: 'checkpoint', story: true, draw: PROP.patchPlatform({ col: safe ? '#5ED28A' : LOOK.c('safe.platform', '#43D4CC'), h: .9, badge: 'button' }), w: platW, at: [platX, y + 6 * U] });
const basket = { id: 'basket', story: true, draw: PROP.basket({ full: true, fill: .9, col: '#E8913C' }), w: 220 * U, at: [basketX, y + 6 * U] };
// v10.2 review: sound words for the silent action, white and outlined in the caption band (the reference keeps text on
// screen through the action: "SLAP!", "CRACK!"). They sit only in the gaps between spoken lines and carry the action
// for a viewer with the sound off. SW(block start, [[block time, word, {hold}]]) adds them; every scene draws them (ui).
const SWORDS = [];
const SW = (a, list) => list.forEach(([t, text, o]) => SWORDS.push([a + t, text, o || {}]));
// a sound word is dropped (whole, never cut short) when its window would overlap a spoken caption: the two texts
// collided in the caption band ('PLONK!' over 'hot!', review of the first final render)
const _swFree = (t0, o) => { const d = .1 + (o.hold ?? .55) + .14; return typeof CHUNKS === 'undefined' || !CHUNKS.some(c => c.s < t0 + d + .05 && c.e > t0 - .05); };
const swUI = (ctx, lt, tt) => { for (const [t0, text, o] of SWORDS) if (_swFree(t0, o)) FX.word(ctx, tt, Object.assign({ text, t0, x: CX, y: CAPCFG.y, size: CAPCFG.size * 1.15, style: 'white', hold: .55, tilt: -.05, shake: .5 }, o)); };
// ============ S1 the hook: Mina's question ============
BLOCK('S1', 'HOOK: WHAT IF?', 3.4, a => {
  const mina = A('mina', { x: minaX, y: minaY, face: 'scheme', faces: [[.2, 'mischief']], looks: [[0, 'cam'], [1.5, 'pip']], do: [[0, 'lean', { dir: 1, mouth: false, k:.42, t: .5 }]] });
  const pip = A('pip', { x: pipStart.x, y: bedY, face: 'happy', faces:[[1.14,'curious'],[1.76,'confused']],looks:[[0,'mina'],[1.48,[padX[0],y]]], do: [[0, 'idle'],[1.14,'lean',{dir:-1,mouth:false,k:.35}]] });
  const mcu = CD.shot('emotion', { actors: [mina], t0: 0, t1: 3, lead: 0, zMul:1.06 });
  return { direct:true, coverage:[[1.04,1.9,tl=>({cam:CD.shot('reaction',{actors:[pip],t0:tl}),focus:'pip'}),'Pip hears Mina'],[2.76,3.4,()=>({cam:CD.shot('insert',{at:[padX[1],y],size:290*U,frac:.68}),focus:[padX[1],y]}),'ordinary floor']], lines: [[0, .25]], shots: [[0, 3.4, (tl, sl) => ({ set: 'bedroom', actors: [mina, pip], props: [...pads(null), plat(false), basket], focus: 'mina', ui: swUI, backing: [{ id: 'mina', col: '#4F7DB8', a: .3 }], cam: CD.move(mcu, Object.assign({}, mcu, { z: mcu.z * 1.07 }), sl, .2, 3.2) }), { sub: 'Mina: what if?' }]] };
});
// ============ S2 Pip is not impressed, then the rule changes the room ============
let tLava = 0;
BLOCK('S2', 'THE FLOOR CHANGES', 7.6, a => {
  const lavaWord = () => WORD_IN(2, 'LAVA', a) ?? 2.25 + LD(2) * .6;
  tLava = lavaWord();
  const pip = A('pip', { x: pipStart.x, y: bedY, face: 'smug', faces: [[tLava + .3, 'shock'], [tLava + 1.70, 'panic']],
    looks: [[0, 'mina'], [tLava + .25, [bedX + 250 * U, y + 60 * U]], [tLava + 1.3, 'cam']],
    do: [[0, 'cross'], [tLava + .25, 'jump', { h: 70 * U, dur: .36, pre: .06, settle: .2 }], [tLava + 1.2, 'cheeks']] });
  const mina = A('mina', { x: minaX, y: minaY, face: 'mischief', faces: [[tLava - .4, 'yell'], [tLava + .6, 'smug']], looks: [[0, 'pip'], [tLava - .2, [padX[0], y]]],
    do: [[0, 'idle'], [1.9, 'pointAt', { target: [padX[1], y], hand: 'L' }]] });
  const k = tl => smooth(clamp((tl - tLava) / 1.6));
  const base = tl => ({ set: 'bedroom', setO: { lava: k(tl), lavaFrom: padX[1] }, actors: [mina, pip], props: [...pads(null, tl > tLava + 1), plat(false), basket], focus: 'pip', ui: swUI });
  SW(a, [[tLava + .62, 'BLOOP!'], [6.15, 'GULP.']]);
  const two = CD.shot('twoShot', { actors: [pip, mina], t0: 0, t1: .75 });
  const mcuM = CD.shot('emotion', { actors: [mina], t0: 1.8, t1: tLava, lead: 1 });
  // v10.2 review: the 9:16 room-wide showed an empty ceiling band over tiny actors; lowered so the lava floor fills the frame
  const wide = (c => Object.assign({}, c, { y: c.y + .14 * H / c.z }))(CD.shot('action', { actors: [pip, mina], t0: tLava, t1: tLava + 1.6, points: [[padX[0] + 40 * U, y]] }));
  const mcuP = CD.shot('emotion', { actors: [pip], t0: tLava + 1.6, t1: 7.5 });
  return { direct:true, coverage:[[0.75,1.85,tl=>({cam:CD.shot('reaction',{actors:[pip],t0:tl}),focus:'pip'}),'dismissal'],[tLava+.76,tLava+1.65,()=>({cam:CD.shot('insert',{at:[padX[1],y],size:290*U,frac:.68}),focus:[padX[1],y]}),'the floor melts'],[6.24,7.6,()=>({cam:CD.shot('insert',{at:[platX,y-platH/2],size:330*U}),focus:[platX,y-platH/2]}),'destination']], lines: [[1, .1], [2, 1.95], [3, tLava + 1.75]], cues: [[tLava + .02, 'magic', .55], [tLava + .4, 'bubble', .3], [tLava + 1.1, 'bubble', .3]],
    shots: [
      [0, 1.85, tl => Object.assign(base(tl), { cam: two }), { sub: 'not impressed' }],
      [1.85, tLava + .05, tl => Object.assign(base(tl), { cam: mcuM, focus: 'mina', backing: [{ id: 'mina', col: '#4F7DB8', a: .3 }] }), { sub: 'the command' }],
      [tLava + .05, tLava + 1.65, tl => Object.assign(base(tl), { cam: wide }), { sub: 'the floor turns to lava' }],
      [tLava + 1.65, 7.6, tl => Object.assign(base(tl), { cam: mcuP }), { sub: 'it is real' }],
    ] };
});
// ============ S3 the rule: the golden sock ============
let tOn = 0;
BLOCK('S3', 'THE GOLDEN SOCK', 6.4, a => {
  const gs = [pipStart.x + 150 * U, bedY - 30 * U];
  const tPick = 2.1; tOn = WORD_IN(5, 'ON', a) ?? 4.2;
  const pipF = tl => A('pip', { x: pipStart.x, y: bedY, face: 'nervous', faces: [[1.6, 'curious'], [tOn, 'determined']], over: tl >= tOn ? { shoeL: GOLD, soleGlow: '#FFE89A' } : {},
    looks: [[0, 'mina'], [1.3, gs]], do: [[0, 'idle'], [tPick, 'pickup', { at: .55, thenLook: [1.0, [pipStart.x - 40 * U, bedY]] }], [tPick + 1.6, 'fist', { hand: 'R' }]] });
  const mina = A('mina', { x: minaX, y: minaY, face: 'smug', looks: [[0, 'pip']], do: [[0, 'pointAt', { target: gs, hand: 'L' }]] });
  const gold = tl => ({ id: 'gold', story: true, rimCol: LOOK.c('gold.outline', '#994B16'), draw: PROP.goldSock(), w: 110 * U, at: [gs[0], gs[1] + 12 * U], rot: -.25, noShadow: true, grip: [0, -60 * U], heldRot: -.3, grab: { by: 'pip', hand: 'R' }, gone: tOn });
  const world = (c, tl) => { if (tl > tOn) { const e = ACT.eval(pipF(tl), tl, tl), ft = e.opts.pose.feet && e.opts.pose.feet.L, fx = ft ? e.opts.x + ft.x : pipStart.x; FX.glow(c, tl, { t0: tOn, x: fx, y: bedY - 10 * U, r: 120 * U, col: '#FFE27A' }); FX.symbol(c, tl, { kind: 'sparkles', t0: tOn, x: fx, y: bedY - 80 * U, s: 90 * U, dur: 1.2 }); } };
  const base = tl => ({ set: 'bedroom', setO: { lava: 1, lavaFrom: padX[1] }, actors: [mina, pipF(tl)], props: [gold(tl), ...pads(null, true), plat(false), basket], world, focus: 'pip', ui: swUI });
  SW(a, [[1.9, 'TING!'], [tOn + .75, 'FWOOSH!']]);
  const mcuM = CD.shot('emotion', { actors: [mina], t0: 0, t1: 1.3, lead: 1 });
  const ins = CD.shot('insert', { at: [gs[0] - 20 * U, gs[1] - 50 * U], size: 200 * U, frac: SZ(.5, .34) });
  // v10.2 review: a two-shot (the single cut Mina's face at the edge on 40 % of its frames)
  const ms = CD.shot('twoShot', { actors: [mina,pipF(0)], t0: tPick, t1: 6,dy:35*U });
  const foot = CD.shot('foot', { at: [pipStart.x - 30 * U, bedY - 40 * U], size: 150 * U });
  // v10.2 review: line 5 has a FIXED place. It used to sit at tOn - .6 while tOn came from the same line's word time,
  // so every re-alignment moved it ~.4 s later (the 'golden sock on' insert shrank from 2.2 s to 0.8 s over three runs)
  return { direct:true, coverage:[[tOn+.66,6.4,tl=>({cam:CD.shot('reaction',{actors:[pipF(tl)],t0:tl}),focus:'pip'}),'ready']], lines: [[4, .1], [5, 3.6]], cues: [[1.35, 'sparkle', .4], [tOn + .02, 'magic', .5], [tOn + .05, 'sparkle', .5]],
    shots: [
      [0, 1.35, tl => Object.assign(base(tl), { cam: mcuM, focus: 'mina', backing: [{ id: 'mina', col: '#4F7DB8', a: .3 }] }), { sub: 'the rule' }],
      [1.35, tPick + .7, tl => Object.assign(base(tl), { cam: ins, focus: gs }), { sub: 'insert: the golden sock' }],
      [tPick + .7, tOn - .05, (tl, sl) => Object.assign(base(tl), { cam: CD.move(ms, Object.assign({}, ms, { z: ms.z * 1.07 }), sl, 0, tOn - tPick - .75) }), { sub: 'he takes it' }],
      [tOn - .05, 6.4, tl => Object.assign(base(tl), { cam: foot, focus: [pipStart.x, bedY] }), { sub: 'insert: golden sock on' }],
    ] };
});
// ============ S4 the crossing: one foot, three cushions, one sinks ============
let hopEnd = 0;
BLOCK('S4', 'THE CROSSING', HP.dur + 1.0, a => {
  const t0 = .2; hopEnd = t0 + HP.dur;
  const pip = A('pip', Object.assign({}, pipStart, { face: 'determined', faces: [[t0 + HP.contacts[3][0] + .1, 'panic'], [t0 + HP.contacts[4][0] + .1, 'determined']], over: { shoeL: GOLD, soleGlow: '#FFE89A' },
    looks: [[0, [platX, y - platH - 60 * U]], [t0 + HP.contacts[3][0], [padX[2], y + 40 * U]], [t0 + HP.contacts[3][1] + .05, [platX, y - platH - 60 * U]]], do: [[0, 'idle'], [t0, 'hop', hp]] }));
  const mina = A('mina', { x: minaX, y: minaY, face: 'smug', look: 'pip', do: [[0, 'cross']] });
  const world = (c, tl) => { const l = tl - t0; proof(c,l); if (l > HP.contacts[3][0]) for (let i = 0; i < 3; i++) FX.dust(c, tl, { kind: 'puff', t0: t0 + HP.contacts[3][0] + i * .18, x: hopPath[2][0] + (i===1?102:-111)*U, y: y - 6 * U, s: .24, col: '#F4EAE0', seed: 31 + i }); };
  const base = tl => ({ set: 'bedroom', setO: { lava: 1, lavaFrom: padX[1] }, actors: [mina, pip], props: [...pads(tl - t0, true), plat(false), basket], world, focus: 'pip', ui: swUI });
  SW(a, [[t0 + HP.contacts[1][0], 'HOP!', { hold: .35 }], [t0 + HP.contacts[4][0] + .05, 'PLONK!']]);
  const zt = H * CD.SIZE.action / G('pip').totalH;
  // look room toward the checkpoint; the extra 80 px keeps Mina (on the bed, behind Pip) fully out of the left edge
  // (her face sat half across it for 0.35 s at the start of the track)
  const track = tl => { const c = CD.track(pip, tl, { frac: CD.SIZE.action, lag: .3, lead: 1, dx: 80 * U }); return Object.assign(c, { y: y - (CD.FLOOR - .5) * H / zt + 30 * U, z: zt }); };
  const wide = CD.shot('establish', { actors: [pip], t0: 0, t1: hopEnd, points: [[platX + 120 * U, y], [bedX - 120 * U, y]] });
  return { direct:true, coverage:[[t0+contact-.24,t0+contact+.45,()=>({cam:CD.shot('insert',{at:[hopPath[2][0],y-78*U],size:188*U,frac:.88}),focus:[hopPath[2][0],y-78*U]}),'protected foot touches lava']], lines: [[6, t0 + HP.contacts[2][0] + .1]], cues: [[t0 + HP.contacts[3][0] + .1, 'splash', .3]],
    shots: [
      [0, hopEnd - .1, tl => Object.assign(base(tl), { cam: LONG ? wide : track(tl) }), { sub: 'one foot across the cushions' }],
      [hopEnd - .1, HP.dur + 1.0, tl => Object.assign(base(tl), { cam: CD.shot('action', { actors: [pip], t0: hopEnd, t1: hopEnd + .9, points: [[basketX, y]] }) }), { sub: 'the checkpoint' }],
    ] };
});
// ============ S5 checkpoint: the room is safe again ============
BLOCK('S5', 'CHECKPOINT', 2.6, a => {
  const st = pipEnd;
  const pip = A('pip', { x: st.x, y: st.y, face: 'grin', over: { shoeL: GOLD, soleGlow: '#FFE89A' }, looks: [[0, 'cam']], do: [[0, 'fist', { hand: 'R' }]] });
  const k = tl => 1 - smooth(clamp((tl - .25) / .8));
  const world = (c, tl) => { if (tl > .2 && tl < 1.2) FX.glow(c, tl, { t0: .2, x: platX, y: y - platH, r: 260 * U * smooth(clamp((tl - .2) / .6)), col: '#7CF0A0' }); };
  const base = tl => ({ set: 'bedroom', setO: { lava: k(tl), lavaFrom: platX }, actors: [pip], props: [...pads(null, false), plat(tl > .2), basket], world, focus: 'pip', ui: swUI });
  SW(a, [[1.1, 'PHEW!']]);
  const mcu = CD.shot('emotion', { actors: [pip], t0: 0, t1: 2.5 });
  // v10.2 review: a slow push (the held close-up was a 1.3 s frozen picture)
  return { direct:true, coverage:[[1.24,2.6,tl=>({cam:CD.shot('insert',{at:[platX,y-platH/2],size:208*U,frac:.63+.11*smooth(clamp((tl-1.24)/1.36))}),focus:[platX,y-platH/2]}),'cleared']], lines: [[7, .15]], cues: [[.2, 'ding', .5], [.3, 'magic', .35]], shots: [[0, 2.6, (tl, sl) => Object.assign(base(tl), { cam: CD.move(mcu, Object.assign({}, mcu, { z: mcu.z * 1.07 }), sl, .6, 2.6) }), { sub: 'Checkpoint!' }]] };
});
// ============ S6 Mom walks in ============
BLOCK('S6', 'MOM', 7.6, a => {
  const st = pipEnd;
  const pip = A('pip', { x: st.x, y: st.y, face: 'grin', faces: [[1.3, 'nervous'], [4.3, 'guilty']], over: { shoeL: GOLD, soleGlow: '#FFE89A' }, looks: [[0, 'cam'], [1.2, 'mom'], [4.9, 'cam']],
    do: [[0, 'idle'], [4.3, 'shrugGrin', { dir: -1 }]] });
  const mom = A('mom', { x: MOMX0, y, face: 'blank', faces: [[2.0, 'suspicious'], [5.5, 'disappointed'], [6.95,'suspicious']], looks: [[0, 'pip'], [6.2, 'mina']], do: [[0, 'walk', { to: MOMX, dur: 1.6, style: 'angry' }], [1.6, 'stare', { dir: 1 }], [2.3, 'pointAt', { target: [st.x, st.y - 400 * U], hand: 'R' }], [5.2, 'hips']] });
  const mina = A('mina', { x: minaX, y: minaY, face: 'smug', faces: [[6.1, 'smile']], looks: [[0, 'pip'], [6.0, [minaX + 200 * U, minaY - 600 * U]]], do: [[0, 'cross'], [6.0, 'innocent', { dir: -1 }]] });
  const base = tl => ({ set: 'bedroom', actors: [mina, pip, mom], props: [...pads(null, false), plat(true), basket], focus: 'mom', ui: swUI });
  SW(a, [[.3, 'STOMP'], [1.05, 'STOMP', { hold: .45 }], [6.0, 'LA-LA-LA~', { hold: .7, tilt: .04, style: 'white' }]]);
  const wide = (c => Object.assign({}, c, { y: c.y + .1 * H / c.z }))(CD.shot('action', { actors: [mom], t0: 0, t1: .87 }));
  const mcuMom = CD.shot('emotion', { actors: [mom], t0: 1.8, t1: 4, lead: 1 });
  const mcuPip = CD.shot('emotion', { actors: [pip], t0: 4, t1: 5.6, lead: -1 });
  const mcuMina = CD.shot('emotion', { actors: [mina], t0: 5.6, t1: 7.5, lead: 1 });
  return { direct:true, coverage:[[6.89,7.6,()=>({cam:mcuMom,focus:'mom'}),'Mom catches Mina'],[0.87,1.85,tl=>({cam:CD.shot('reaction',{actors:[pip],t0:tl}),focus:'pip'}),'hears steps'],[2.96,3.83,()=>({cam:CD.shot('insert',{at:[st.x,st.y-36*U],size:168*U,frac:.82}),focus:[st.x,st.y-36*U]}),'one sock']], lines: [[8, 2.15], [9, 4.45]], cues: [[.4, 'step', .3], [5.7, 'pop', .25]],
    shots: [
      [0, 1.85, tl => Object.assign(base(tl), { cam: CD.shot('foot',{at:[ACT.eval(mom,tl,tl).opts.x,y-58*U],size:210*U,frac:.73}),focus:[MOMX0,y] }), { sub: 'Mom walks in' }],
      [1.85, 4.25, tl => Object.assign(base(tl), { cam: mcuMom }), { sub: 'the question' }],
      [4.25, 5.65, tl => Object.assign(base(tl), { cam: mcuPip, focus: 'pip' }), { sub: 'Science?' }],
      [5.65, 7.6, tl => Object.assign(base(tl), { cam: mcuMina, focus: 'mina', backing: [{ id: 'mina', col: '#4F7DB8', a: .3 }] }), { sub: 'innocent Mina' }],
    ] };
});
// ============ S7 the loop: Mina says it again ============
BLOCK('S7', 'LOOP', 3.55, a => {
  const mina = A('mina', { x: minaX, y: minaY, face: 'mischief', faces: [[1.2, 'scheme']], looks: [[0, 'cam']], do: [[0, 'lean', { dir: 1, mouth: false, k:.42, t: .4 }]] });
  const st = pipEnd;
  // v10.2 review: the ending holds on Pip (the old 1.8 s end hold on Mina was a frozen picture): the cracks come back
  const pip = A('pip', { x: st.x, y: st.y, face: 'grin', faces: [[2.3, 'shock'], [2.79, 'panic']], over: { shoeL: GOLD, soleGlow: '#FFE89A' }, looks: [[0, 'cam'], [2.2, [st.x, y + 80 * U]], [3.0, 'cam']], do: [[0, 'idle'], [2.76, 'cheeks']] });
  const k = tl => .3 * smooth(clamp((tl - 1.8) / .8));
  const mcu = CD.shot('emotion', { actors: [mina], t0: 0, t1: 2.1, lead: 1 });
  const mcuP = CD.shot('reaction', { actors: [pip], t0: 2.1, t1: 4.2 });
  SW(a, [[2.2, 'CRACK!']]);
  const base = tl => ({ set: 'bedroom', setO: { lava: k(tl), lavaFrom: minaX }, actors: [mina, pip], props: [...pads(null, false), plat(true), basket], ui: swUI });
  return { direct:true, lines: [[10, .3]], cues: [[1.85, 'magic', .4], [2.2, 'bubble', .35]],
    shots: [[0, 2.1, (tl, sl) => Object.assign(base(tl), { focus: 'mina', backing: [{ id: 'mina', col: '#4F7DB8', a: .3 }], cam: CD.move(mcu, Object.assign({}, mcu, { z: mcu.z * 1.1 }), sl, .3, 2.1, 'in') }), { sub: 'again' }],
            [2.1, 3.55, (tl, sl) => Object.assign(base(tl), { focus: 'pip', cam: CD.move(mcuP, Object.assign({}, mcuP, { z: mcuP.z * 1.08 }), sl, 0, 2.1) }), { sub: 'not again' }]] };
});
const SHOTS = STORY.shots, CUES = STORY.cues;
const MUSIC = [[0,'happy'],[5.35,'tense'],[11,'mystery'],[17.4,'hype'],[21,'happy'],[25.45,'silence'],[28.85,'mystery']];
if (typeof window !== 'undefined') { window.SUITE = STORY.suite; window.VOICE_AT = STORY.voiceAt; }
