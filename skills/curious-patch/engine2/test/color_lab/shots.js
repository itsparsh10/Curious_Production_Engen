// =====================================================================================
//  Colour lab (v10.2): nine fixed scenes, identical pose / camera / timing, rendered once per LOOK variant
//  (EPISODE.look 'A' | 'B' | 'C') and per format. tools/color_lab.js renders each case three times (full, without the
//  cast and props, without the props) so the masks of the subject and the story object come from the renderer itself.
// =====================================================================================
const LONG = FORMAT === 'long';
const A = (id, o) => ACT.make(id, o);
const G = id => CP.metrics(id, S0);
const SZ = (s, l) => LONG ? l : s;
const PS = () => LOOK.v().propScale;               // story-object size of the variant (C: +25 %)
const BR = SPOTS('bedroom'), KT = SPOTS('kitchen'), HW = SPOTS('hallway'), LV = SPOTS('lava', { level: .7 });
const SHOTS = [], CASES = [];
let T = 0;
const add = (id, label, fn) => { const a = T; T += 1; SHOTS.push(shot(a, T, scene(lt => Object.assign({ style: { push: 0, float: false }, cutIn: 0 }, fn(lt))), { tr: 'cut' })); CASES.push({ id, label, t: a + .5 }); };
const camOn = (x, y, z) => CAM.base({ x, y, z });
// 1 bedroom daylight: Pip at rest, MS
add('bedroom_day', 'Bedroom daylight', () => ({ set: 'bedroom', actors: [A('pip', { x: BR.center[0], y: BR.center[1], face: 'happy' })], cam: { on: 'pip', size: SZ('MS', 'MWS') } }));
// 2 bedroom emotional: evening, sad mood
add('bedroom_sad', 'Bedroom emotional (evening, sad)', () => ({ set: 'bedroom', setO: { time: 'evening' }, mood: 'sad', moodK: .7, actors: [A('pip', { x: BR.center[0], y: BR.center[1], face: 'sad', do: [[0, 'idle']] })], cam: { on: 'pip', size: SZ('MCU', 'MS') } }));
// 3 golden sock discovery: the collectible at head height next to Pip
{ const g = G('pip'), x = BR.center[0] - SZ(90, 200) * U, y = BR.center[1], gx = x + SZ(290, 420) * U, gy = y + g.hY + g.hh * .9;
  add('gold_sock', 'Golden sock discovery', () => ({ set: 'bedroom', actors: [A('pip', { x, y, face: 'greedy', look: [gx, gy - 40 * U] })],
    props: [{ id: 'gold', story: true, rimCol: LOOK.c('gold.outline', '#2A1E2E'), draw: PROP.goldSock(), w: 96 * U * PS(), at: [gx, gy], rot: .1, glow: '#FFE89A', noShadow: true }],
    focus: [gx - 80 * U, gy - 60 * U], cam: camOn((x + gx) / 2, y + g.hY + g.hh * .7, SZ(1.75, 1.45)) })); }
// 3b-3d the golden sock with a local treatment instead of the glow (the glow LIGHTENS a pale wall: worse separation)
{ const g = G('pip'), x = BR.center[0] - SZ(90, 200) * U, y = BR.center[1], gx = x + SZ(290, 420) * U, gy = y + g.hY + g.hh * .9;
  for (const [id, label, col, a] of [['gold_teal', 'Golden sock: teal backing', '#2E8C93', .55], ['gold_purple', 'Golden sock: muted purple backing', '#6A4C9C', .5], ['gold_dark', 'Golden sock: dark backing', '#3A2A3A', .45]])
    add(id, label, () => ({ set: 'bedroom', actors: [A('pip', { x, y, face: 'greedy', look: [gx, gy - 40 * U] })],
      props: [{ id: 'gold', story: true, rimCol: LOOK.c('gold.outline', '#2A1E2E'), draw: PROP.goldSock(), w: 96 * U * PS(), at: [gx, gy], rot: .1, noShadow: true }],
      backing: [{ at: [gx - 10 * U, gy - 55 * U * PS()], r: 105 * U * PS(), col, a, sy: 1.1 }],
      focus: [gx - 80 * U, gy - 60 * U], cam: camOn((x + gx) / 2, y + g.hY + g.hh * .7, SZ(1.75, 1.45)) })); }
// 4 Mom inspection: holding the sock up at face height
{ const m = G('mom'), x = BR.center[0] - SZ(60, 120) * U, y = BR.center[1], sw = 100 * U * PS();
  add('mom_inspect', 'Mom inspection', () => ({ set: 'bedroom', actors: [A('mom', { x, y, face: 'suspicious', do: [[0, 'present', {}]], look: [x + 170 * U, y + m.hY + m.hh * .6] })],
    props: [{ id: 'sock', story: true, draw: PROP.sock({ col: '#F4F1E8', stripe: '#7FB8FF' }), w: sw, at: [x + 170 * U, y + m.hY + m.hh * 1.2], rot: 0, noShadow: true }],
    cam: { on: 'mom', size: SZ('MCU', 'MS'), dx: 60 * U } })); }
// 5 Mina command: MCU against the warm wall (C adds the cool local backing)
add('mina_command', 'Mina command', () => ({ set: 'bedroom', actors: [A('mina', { x: BR.center[0], y: BR.center[1], face: 'mischief', do: [[0, 'point', { dir: 1 }]] })],
  backing: [{ id: 'mina', col: '#4F7DB8', a: .34 }], cam: { on: 'mina', size: SZ('MCU', 'MS') } }));
// 6 kitchen Dad lift: carrying the full basket
{ const g = G('dad'), x = KT.center[0], y = KT.center[1], bw = 300 * U * Math.min(1.12, PS());
  add('kitchen_dad', 'Kitchen: Dad and the basket', () => ({ set: 'kitchen', actors: [A('dad', { x, y, face: 'overconfident', do: [[0, 'carry']] })],
    props: [{ id: 'basket', story: true, draw: PROP.basket({ full: true, fill: .95, col: '#E8913C' }), w: bw, at: [x + SZ(260, 380) * U, y + 14 * U] }],
    cam: { on: 'dad', size: SZ('MWS', 'WS'), dx: SZ(110, 160) * U } })); }
// 7 hallway walking
add('hallway_walk', 'Hallway walking', () => ({ set: 'hallway', actors: [A('pip', { x: HW.center[0] - 200 * U, y: HW.center[1], face: 'determined', do: [[0, 'walk', { to: HW.center[0] + 400 * U, dur: 2 }]] })], cam: { on: 'pip', size: SZ('MWS', 'WS') } }));
// 8 lava world: Pip on the safe slab, the drop visible
add('lava', 'Lava world', () => ({ set: 'lava', setO: { level: .7 }, actors: [A('pip', { x: LV.high2[0] - 80 * U, y: LV.high2[1], face: 'nervous' })], cam: { on: 'pip', size: 'WS', dy: SZ(120, 60) * U } }));
// 9 pillow challenge: the bedroom floor is lava, cushions are the safe route
{ const y = BR.center[1], x0 = BR.center[0] - SZ(300, 420) * U;
  add('pillows', 'Pillow challenge (lava floor)', () => ({ set: 'bedroom', setO: { lava: 1 },
    actors: [A('pip', { x: x0 + 260 * U, y: y - 95 * U + 26 * U, face: 'nervous', over: { shoeL: '#FFC93C', soleGlow: '#FFE89A' } })],
    props: [0, 1, 2].map(i => ({ id: 'c' + i, story: true, draw: PROP.pillow({ col: ['#FFF6E0', '#FFB3CF', '#BDE7FF'][i], pattern: i % 2 ? 'stripe' : 'dots', h: .5, press: i === 1 ? .5 : 0 }), w: 190 * U, at: [x0 + i * 250 * U, y] })),
    cam: { on: 'pip', size: SZ('MWS', 'WS'), dx: 80 * U } })); }
if (typeof window !== 'undefined') window.CASES = CASES;
const CUES = []; const MUSIC = [[0, 'happy']];
