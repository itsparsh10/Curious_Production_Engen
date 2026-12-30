// =====================================================================================
//  V10.2 evidence gallery: every set, the bedroom story states, the camera director's sizes and the character acting
//  sheets, one engine still per case (tools/stills.js renders window.CASES). Build it once per LOOK variant
//  (EPISODE.look 'A' = V10.1 colours, 'C' = V10.2) and per format. Nothing here is choreography for a film: each case
//  is one fixed situation so the A / C and short / long stills compare like for like.
// =====================================================================================
const LONG = FORMAT === 'long';
const A = (id, o) => ACT.make(id, o);
const G = id => CP.metrics(id, S0);
const SZ = (s, l) => LONG ? l : s;
const CD = CAMDIR;
const SHOTS = [], CASES = [];
let T = 0;
const add = (group, id, label, fn, dur = 1, at = .6) => { const a = T; T += dur; SHOTS.push(shot(a, T, scene(lt => Object.assign({ style: { push: 0, float: false }, cutIn: 0, fx: { autoPunch: false } }, fn(lt))), { tr: 'cut' })); CASES.push({ group, id, label, t: a + at }); };
const spot = (name, o) => { const s = SPOTS(name, o || {}); return s.center || s.c || s.start || s.spawn || [CX, FLOOR]; };
const BR = SPOTS('bedroom');
// ---------- 1. every set: Pip at the main spot, a wide establishing frame ----------
const SETLIST = [['bedroom'], ['livingRoom'], ['kitchen'], ['hallway'], ['classroom'], ['backyard'], ['street'], ['schoolExterior'],
  ['patchPark'], ['obby'], ['lava', { level: .7 }], ['tycoon'], ['hatchArena'], ['voidServer'], ['skyIsland']];
for (const [name, so] of SETLIST) {
  const p = spot(name, so);
  add('sets', 'set_' + name, name, () => ({ set: name, setO: so || {}, actors: [A('pip', { x: p[0], y: p[1], face: 'happy' })], cam: { on: 'pip', size: SZ('WS', 'WS') } }));
}
// ---------- 2. the bedroom story states (one room, eleven situations) ----------
{ const y = BR.center[1], x = BR.center[0], g = G('pip');
  const pip = o => A('pip', Object.assign({ x, y, face: 'happy' }, o));
  const mom = o => A('mom', Object.assign({ x: x + SZ(260, 420) * U, y, flip: true, face: 'blank' }, o));
  const cam = { on: 'pip', size: SZ('WS', 'WS') };
  const gx = x + SZ(290, 420) * U, gy = y + g.hY + g.hh * .9;
  const S = [
    ['normal', 'NORMAL', () => ({ actors: [pip()] })],
    ['warm', 'WARM AFTERNOON', () => ({ actors: [pip()], light: { look: 'warm', k: .9 } })],
    ['evening', 'EVENING', () => ({ setO: { time: 'evening' }, light: { look: 'evening', k: .8 }, actors: [pip({ face: 'relieved' })] })],
    ['night', 'NIGHT', () => ({ setO: { time: 'night' }, light: { look: 'night', k: .8 }, actors: [pip({ face: 'sleepy' })] })],
    ['suspicion', 'SUSPICION', () => ({ mood: 'mystery', moodK: .55, actors: [pip({ face: 'guilty', x: x - 120 * U }), mom({ face: 'suspicious', x: x + SZ(220, 380) * U })], focus: 'mom' })],
    ['discovery', 'DISCOVERY', () => ({ actors: [pip({ x: x - SZ(90, 200) * U, face: 'greedy', look: [gx, gy - 40 * U] })], focus: [gx, gy],
      props: [{ id: 'gold', story: true, rimCol: LOOK.c('gold.outline', '#2A1E2E'), draw: PROP.goldSock(), w: 96 * U * LOOK.v().propScale, at: [gx, gy], rot: .1, noShadow: true }],
      backing: [{ at: [gx - 10 * U, gy - 55 * U], r: 110 * U, col: '#2E8C93', a: .55, sy: 1.1 }] })],
    ['magic', 'MAGICAL TRANSFORMATION', () => ({ setO: { lava: .3, lavaFrom: x - 200 * U }, actors: [pip({ face: 'shock' }), A('mina', { x: x - SZ(330, 480) * U, y, face: 'mischief', do: [[0, 'pointAt', { target: [x - 200 * U, y], hand: 'R' }]] })],
      world: (c, tl) => { FX.glow(c, tl, { t0: 0, x: x - 200 * U, y: y - 10 * U, r: 220 * U, col: '#FFE27A' }); FX.symbol(c, tl, { kind: 'sparkles', t0: 0, x: x - 200 * U, y: y - 120 * U, s: 120 * U, dur: 2 }); } })],
    ['danger', 'DANGER', () => ({ light: { look: 'danger', k: .55 }, actors: [pip({ face: 'panic' })] })],
    ['lava', 'LAVA TRANSFORMATION', () => ({ setO: { lava: 1 }, actors: [pip({ y: y - 95 * U + 26 * U, x: x + 0, face: 'nervous', over: { shoeL: '#FFC93C', soleGlow: '#FFE89A' } })],
      props: [0, 1, 2].map(i => ({ id: 'c' + i, story: true, rimCol: '#2E6F78', draw: PROP.pillow({ col: ['#FFF6E0', '#FFB3CF', '#BDE7FF'][i], pattern: i % 2 ? 'stripe' : 'dots', h: .5, press: i === 1 ? .5 : 0 }), w: 190 * U, at: [x - 250 * U + i * 250 * U, y] })) })],
    ['chaos', 'POST-CHAOS', () => ({ actors: [pip({ face: 'dizzy' })],
      props: [{ id: 's1', draw: PROP.sock({ col: '#F4F1E8', stripe: '#7FB8FF' }), w: 100 * U, at: [x - 240 * U, y], rot: -1.4, noShadow: true },
              { id: 's2', draw: PROP.sock({ col: '#FFFFFF', stripe: '#FF4F6E', mirror: true }), w: 100 * U, at: [x + 230 * U, y], rot: 1.3, noShadow: true },
              { id: 'p1', draw: PROP.pillow({ col: '#FFB3CF', pattern: 'stripe', h: .5 }), w: 180 * U, at: [x + SZ(330, 480) * U, y], rot: .35 },
              { id: 'bk', draw: PROP.basket(), w: 250 * U, at: [x - SZ(360, 520) * U, y + 6 * U], rot: -.5 }] })],
    ['restored', 'RESTORED', () => ({ actors: [pip({ face: 'relieved' })],
      props: [{ id: 'bk', story: true, draw: PROP.basket({ full: true, fill: .9 }), w: 250 * U, at: [x - SZ(330, 480) * U, y + 6 * U] }] })],
  ];
  // framed by the camera director (feet low in frame, the whole situation in): the actors and the room's width around them
  for (const [id, label, fn] of S) add('bedroom_states', 'state_' + id, label, () => { const o = fn(); return Object.assign({ set: 'bedroom', cam: CD.shot('establish', { actors: o.actors, points: [[x - SZ(380, 640) * U, y], [x + SZ(380, 640) * U, y]] }) }, o); });
}
// ---------- 3. the camera director: one moment, every intent ----------
{ const y = BR.center[1], x = BR.center[0] - SZ(120, 200) * U, mx = BR.center[0] + SZ(180, 260) * U;
  const pip = A('pip', { x, y, face: 'guilty', looks: [[0, 'mom']] }), mom = A('mom', { x: mx, y, flip: true, face: 'suspicious', looks: [[0, 'pip']] });
  const sock = { id: 'sock', story: true, draw: PROP.sock({ col: '#F4F1E8', stripe: '#7FB8FF' }), w: 125 * U, at: [x + 30 * U, y - 52 * U], rot: Math.PI / 2, noShadow: true };
  const base = { set: 'bedroom', actors: [pip, mom], props: [sock], focus: 'pip' };
  const C = [
    ['establish', 'establish', () => CD.shot('establish', { actors: [pip, mom] })],
    ['action', 'action (full body, the swept move fits)', () => CD.shot('action', { actors: [pip, mom] })],
    ['twoShot', 'two-shot', () => CD.shot('twoShot', { actors: [pip, mom] })],
    ['dialogue', 'dialogue single (Mom)', () => CD.shot('dialogue', { actors: [mom], lead: -1 })],
    ['emotion', 'emotion close-up (Pip)', () => CD.shot('emotion', { actors: [pip], lead: 1 })],
    ['reaction', 'reaction (Pip)', () => CD.shot('reaction', { actors: [pip], lead: 1 })],
    ['insert', 'insert: the evidence', () => CD.shot('insert', { prop: sock, frac: SZ(.34, .28) })],
    ['foot', 'insert: foot', () => CD.shot('foot', { at: [x, y - 30 * U], size: 130 * U })],
    ['low', 'low angle (Mom looms)', () => CD.shot('dialogue', { actors: [mom], lead: -1, angle: 'low' })],
    ['high', 'high angle (Pip small)', () => CD.shot('reaction', { actors: [pip], lead: 1, angle: 'high' })],
  ];
  for (const [id, label, cf] of C) add('cameras', 'cam_' + id, label, () => Object.assign({}, base, { cam: cf() }));
}
// ---------- 4. character acting: four characters x ten feelings (MCU), walk styles, gesture clips ----------
{ const y = BR.center[1], x = BR.center[0];
  const FACES = ['happy', 'curious', 'suspicious', 'shock', 'angry', 'sad', 'guilty', 'smug', 'determined', 'relieved'];
  for (const id of ['pip', 'mina', 'mom', 'dad'])
    for (const f of FACES)
      { const ac = A(id, { x, y, face: f, faces: [[.01, f]], do: [[0, 'idle']] }); add('faces', 'face_' + id + '_' + f, id + ' ' + f, () => ({ set: 'bedroom', actors: [ac], cam: CD.shot('reaction', { actors: [ac], t0: .9 }) }), 1.2, .9); }
  for (const st of Object.keys(PHYS.WALKSTYLE))
    add('walks', 'walk_' + st, 'walk: ' + st, () => ({ set: 'hallway', actors: [A('pip', { x: SPOTS('hallway').center[0] - 260 * U, y: SPOTS('hallway').center[1], face: { normal: 'happy', nervous: 'nervous', proud: 'smug', excited: 'grin', angry: 'angry', tired: 'sleepy', late: 'panic', sneak: 'scheme' }[st] || 'happy', do: [[0, 'walk', { to: SPOTS('hallway').center[0] + 500 * U, dur: 2.2, style: st }]] })], cam: { on: 'pip', size: SZ('MWS', 'MWS') } }), 2.2, 1.05);
  const GEST = [['pointAt', { target: [x + 500 * U, y - 300 * U], hand: 'R' }, 'determined'], ['stopPalm', {}, 'angry'], ['innocent', { dir: 1 }, 'smile'], ['cover', {}, 'guilty'],
    ['lean', { dir: 1, k: .8 }, 'curious'], ['deflate', {}, 'sad'], ['gloat', {}, 'smug'], ['shrugGrin', {}, 'grin'], ['fist', { hand: 'R' }, 'determined'], ['cheeks', {}, 'panic']];
  for (const [c, p, f] of GEST)
    { const ac = A('pip', { x, y, face: f, do: [[0, 'idle'], [.1, c, p]] }); add('gestures', 'gest_' + c, 'clip: ' + c, () => ({ set: 'bedroom', actors: [ac], cam: CD.shot('dialogue', { actors: [ac], t0: .6, t1: 1.3 }) }), 1.6, 1.1); }
}
if (typeof window !== 'undefined') window.CASES = CASES;
const CUES = []; const MUSIC = [[0, 'happy']];
