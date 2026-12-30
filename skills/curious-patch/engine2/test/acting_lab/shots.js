// V10.2 acting lab: walk personalities and gesture clips per character, one shot each, static camera, labelled.
// window.SUITE lists them so motion_qa.py checks the planted feet of every style.
const LONG = FORMAT === 'long';
const A = (id, o) => ACT.make(id, Object.assign({ gesture: false }, o));
const HW = SPOTS('hallway'), BR = SPOTS('bedroom'), y = HW.center[1];
const SUITE = [], SHOTS = []; let T = 0;
function LAB(id, ctx, lt, t, name) { SCREEN(ctx); ctx.save(); const k = U * (LONG ? .7 : 1); ctx.font = `600 ${Math.round(34 * k)}px Fredoka`; const w = ctx.measureText(name).width + 34 * k; ctx.globalAlpha = .85; ctx.fillStyle = '#1E1B2E'; rrect(ctx, 24 * k, 24 * k, w, 58 * k, 16 * k); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(name, 41 * k, 54 * k); ctx.restore(); }
function add(id, name, dur, fn) { const a = T; T += dur; SHOTS.push(shot(a, T, scene(lt => Object.assign({ style: { push: 0, float: false }, cutIn: 0, lockCam: true }, fn(lt), { ui: ctx => LAB(id, ctx, lt, 0, name) })))); SUITE.push({ id, name, shots: [{ sub: '', t0: a, t1: T }] }); }
const xl = HW.center[0] - (LONG ? 620 : 380) * U, xr = HW.center[0] + (LONG ? 620 : 380) * U;
const FITC = (x0, x1, top = 520 * U) => { const fl = LONG ? .86 : .8, z = Math.min(W / (x1 - x0), (H * fl - H * .05) / top); return CAM.base({ x: (x0 + x1) / 2, y: y - (fl - .5) * H / z, z }); };
const walkCam = FITC(xl - 140 * U, xr + 140 * U);
for (const [who, style, face] of [['pip', 'normal', 'happy'], ['pip', 'nervous', 'nervous'], ['pip', 'excited', 'grin'], ['pip', 'sneak', 'suspicious'], ['pip', 'tired', 'sleepy'], ['pip', 'late', 'panic'], ['mom', 'angry', 'angry'], ['mom', 'normal', 'blank'], ['dad', 'proud', 'overconfident'], ['mina', 'sneak', 'mischief']])
  add(`W_${who}_${style}`, `${who.toUpperCase()} walk: ${style}`, 2.9, () => ({ set: 'hallway', setO: { fg: false }, actors: [A(who, { x: xl, y, face, do: [[0, 'idle'], [.2, 'walk', { to: xr, style, dur: style === 'late' ? 1.3 : 2.4 }], [style === 'late' ? 1.5 : 2.6, 'idle']] })], cam: walkCam }));
const gx = BR.center[0];
const gCam = (id) => CAMDIR.shot('dialogue', { actors: [A(id, { x: gx, y: BR.center[1] })], t0: 0, t1: 0 });
for (const [who, clip, p, face] of [['pip', 'stopPalm', {}, 'shock'], ['pip', 'innocent', {}, 'smile'], ['pip', 'shrugGrin', {}, 'embarrassed'], ['pip', 'cover', {}, 'guilty'], ['mom', 'pointAt', { target: [gx + 500 * U, BR.center[1] - 300 * U] }, 'suspicious'], ['mom', 'hips', {}, 'disappointed'], ['dad', 'gloat', {}, 'overconfident'], ['dad', 'deflate', {}, 'embarrassed'], ['mina', 'lean', { dir: 1, mouth: true }, 'scheme'], ['mina', 'fist', {}, 'smug']])
  add(`G_${who}_${clip}`, `${who.toUpperCase()}: ${clip}`, 1.6, () => ({ set: 'bedroom', actors: [A(who, { x: gx, y: BR.center[1], face, do: [[0, 'idle'], [.25, clip, p]] })], cam: gCam(who) }));
if (typeof window !== 'undefined') window.SUITE = SUITE;
const CUES = [], MUSIC = [[0, 'happy']];
