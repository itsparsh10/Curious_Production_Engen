// FX + transition capability sheets. Run from engine2:
//   NODE_PATH=../../../kit/node_modules node tools/test.js fx. --format short   (and --format long)
// Every effect is shown at 3-4 times across its life over a simple set with a cast member for scale;
// every transition at k = .2 / .5 / .8 between two clearly different frames (t is used as k).
function _fxt_room(ctx, o = {}) {
  const wall = o.wall || PAL.wallBlue, fl = FLOOR;
  const g = ctx.createLinearGradient(0, 0, 0, fl); g.addColorStop(0, lighten(wall, .12)); g.addColorStop(1, darken(wall, .06));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, fl);
  panel(ctx, W * .58, H * .18, W * .3, H * .2, PAL.sky, { r: 18 * U });
  ctx.fillStyle = PAL.cream; ctx.fillRect(W * .58 + W * .15 - 4 * U, H * .18, 8 * U, H * .2);
  panel(ctx, W * .08, fl - H * .2, W * .22, H * .2, PAL.wood, { r: 14 * U });
  const f = ctx.createLinearGradient(0, fl, 0, H); f.addColorStop(0, o.floor || '#E7C9A0'); f.addColorStop(1, darken(o.floor || '#E7C9A0', .12));
  ctx.fillStyle = f; ctx.fillRect(0, fl, W, H - fl);
  seg(ctx, 0, fl, W, fl, 5 * U);
}
function _fxt_out(ctx, o = {}) {
  const g = ctx.createLinearGradient(0, 0, 0, FLOOR); g.addColorStop(0, '#7CC8FF'); g.addColorStop(1, '#CDEBFF');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, FLOOR);
  circle(ctx, W * .8, H * .12, 70 * U); fillStroke(ctx, PAL.sun, 5 * U);
  for (const [cx, cy] of [[W * .25, H * .14], [W * .55, H * .24]]) { ellipse(ctx, cx, cy, 120 * U, 45 * U); fillStroke(ctx, '#FFFFFF', 5 * U); }
  ctx.fillStyle = PAL.grass; ctx.fillRect(0, FLOOR - 40 * U, W, H); seg(ctx, 0, FLOOR - 40 * U, W, FLOOR - 40 * U, 5 * U);
}
const _fxt_hero = (ctx, t, o = {}) => CP.draw(ctx, Object.assign({ id: 'pip', x: CX - W * .25, y: FLOOR, s: S0, pose: 'idle', face: 'happy', t }, o));
const _fxt_lab = (ctx, s) => { SCREEN(ctx); text(ctx, s, CX, H - 50 * U, 34 * U, '#fff', INK, 8 * U, FONT, 800); };
// two clearly different frames for transitions (cached canvases; content does not depend on t)
let _fxt_AB_c = null;
function _fxt_AB() {
  if (_fxt_AB_c) return _fxt_AB_c;
  const mk = fn => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); fn(x); return c; };
  const A = mk(x => { _fxt_room(x, { wall: PAL.wallPink }); CP.draw(x, { id: 'pip', x: CX, y: FLOOR, s: S0 * 1.2, pose: 'wave', face: 'grin', t: 0 }); text(x, 'A', W * .15, H * .1, 120 * U, '#fff', INK, 14 * U, TITLE, 400); });
  const B = mk(x => { _fxt_out(x); CP.draw(x, { id: 'dad', x: CX, y: FLOOR, s: S0 * 1.2, pose: 'cheer', face: 'laugh', t: 0 }); text(x, 'B', W * .15, H * .1, 120 * U, '#fff', INK, 14 * U, TITLE, 400); });
  return (_fxt_AB_c = [A, B]);
}
// ---------------- A. generic emitter ----------------
TEST('fx.emit', (ctx, t) => {
  _fxt_room(ctx); _fxt_hero(ctx, t, { x: W * .12, s: S0 * .7 });
  const shapes = ['circle', 'square', 'star', 'spark', 'streak', 'puff', 'heart', 'coin', 'confetti', 'drop', 'flake', 'shard', 'cube', 'gem', 'cash', 'note'];
  shapes.forEach((sh, i) => {
    const c = i % 4, r = Math.floor(i / 4), x = W * (.2 + .2 * c), y = H * (.18 + .17 * r);
    FX.emit(ctx, t, { t0: 0, n: 9, seed: i + 1, x, y, shape: sh, angle: -Math.PI / 2, spread: 2.2, speed: [150 * U, 320 * U], gravity: 380 * U, drag: 1.5,
      life: [1.6, 2], size: [12 * U, 18 * U], spin: [1, 4], colors: ['#FF5E7E', '#FFC62E', '#2F6BFF', '#22C46E'], outline: sh !== 'confetti' && sh !== 'streak', orient: sh === 'streak' || sh === 'drop' ? 'vel' : undefined, streak: .08, fade: .2 });
    SCREEN(ctx); text(ctx, sh, x, y + 120 * U, 26 * U, '#fff', INK, 6 * U, FONT, 800);
  });
}, { times: [.05, .3, .7, 1.4] });
// ---------------- B. effects ----------------
TEST('fx.confetti', (ctx, t) => {
  _fxt_room(ctx); _fxt_hero(ctx, t, { x: CX, pose: 'cheer', face: 'laugh' });
  FX.confetti(ctx, t, { kind: 'cannons', t0: 0 });
  FX.confetti(ctx, t, { kind: 'burst', t0: .1, x: CX, y: H * .35, n: 50, seed: 3 });
  FX.confetti(ctx, t, { kind: 'rain', t0: -3, rate: 30, seed: 9 });
}, { times: [.05, .25, .7, 1.6] });
TEST('fx.sparks', (ctx, t) => {
  _fxt_room(ctx, { wall: '#3A3566' }); _fxt_hero(ctx, t, { x: W * .3, face: 'shock' });
  FX.sparks(ctx, t, { t0: 0, x: W * .62, y: H * .45 });
  FX.sparks(ctx, t, { t0: .05, x: W * .7, y: FLOOR, angle: -Math.PI / 2, spread: 1.4, n: 14, seed: 4 });
}, { times: [.02, .08, .18, .35] });
TEST('fx.smoke', (ctx, t) => {
  _fxt_room(ctx); _fxt_hero(ctx, t, { x: W * .25, face: 'worried' });
  FX.smoke(ctx, t, { t0: 0, x: W * .65, y: FLOOR - 40 * U, n: 9 });
  FX.smoke(ctx, t, { t0: 0, x: W * .65, y: H * .3, rate: 8, dur: 2, col: '#BDB4C9', size: [22 * U, 36 * U], seed: 8 });
}, { times: [.15, .5, .9, 1.4] });
TEST('fx.poof', (ctx, t) => {
  _fxt_room(ctx);
  const x = CX, y = FLOOR, hd = FX.headOf('pip', x, y, S0);
  // the swap happens while the cloud fully covers (cover == 1)
  if (t < .15) CP.draw(ctx, { id: 'pip', x, y, s: S0, face: 'shock', t }); else CP.draw(ctx, { id: 'dad', x, y, s: S0, pose: 'hips', face: 'smug', t });
  const cover = FX.poof(ctx, t, { t0: 0, x, y: hd.cy + 120 * U, r: 230 * U, hold: .4 });
  _fxt_lab(ctx, `cover ${cover.toFixed(2)}`);
}, { times: [.033, .2, .5, .6] });
TEST('fx.dust', (ctx, t) => {
  _fxt_room(ctx);
  const jy = t < .02 ? -120 * U : 0;
  _fxt_hero(ctx, t, { x: W * .3, y: FLOOR + jy, pose: 'jump' });
  FX.dust(ctx, t, { kind: 'land', t0: .02, x: W * .3, y: FLOOR });
  const rx = tt => W * .55 + (tt + .2) * 280 * U;
  CP.draw(ctx, { id: 'leo', x: rx(t), y: FLOOR, s: S0 * .8, pose: 'run', face: 'grin', t });
  FX.dust(ctx, t, { kind: 'skid', t0: -.2, dur: 1, path: tt => [rx(tt), FLOOR], dir: 1, seed: 4 });
}, { times: [.05, .2, .4, .7] });
TEST('fx.fire', (ctx, t) => {
  _fxt_room(ctx, { wall: '#BFD9C5' }); _fxt_hero(ctx, t, { x: W * .2, face: 'shock' });
  FX.fire(ctx, t, { t0: 0, x: W * .62, y: FLOOR, size: 230 * U });
  FX.fire(ctx, t, { t0: .1, x: CX, y: H * .4, w: W * .9, size: 170 * U, seed: 9, dur: 1.2 });
}, { times: [.04, .4, .85, 1.45] });
TEST('fx.water', (ctx, t) => {
  _fxt_room(ctx, { floor: '#9EDBF5' }); _fxt_hero(ctx, t, { x: W * .16, s: S0 * .8 });
  FX.water(ctx, t, { kind: 'splash', t0: 0, x: W * .6, y: FLOOR + 60 * U, floor: FLOOR + 90 * U });
  FX.water(ctx, t, { kind: 'drip', t0: -.4, x: W * .85, y: H * .2, floor: FLOOR + 40 * U, period: 1.3 });
  FX.water(ctx, t, { kind: 'spray', t0: -1, x: W * .4, y: H * .12, angle: Math.PI / 2 + .25, seed: 5 });
}, { times: [.05, .18, .4, .75] });
TEST('fx.water.rain', (ctx, t) => {
  _fxt_out(ctx); _fxt_hero(ctx, t, { x: CX, face: 'sad' });
  ctx.fillStyle = 'rgba(40,50,90,.35)'; ctx.fillRect(0, 0, W, H);
  FX.water(ctx, t, { kind: 'rain', t0: 0, floor: FLOOR - 20 * U });
  FX.water(ctx, t, { kind: 'ripple', t0: 0, x: CX + 200 * U, y: FLOOR + 80 * U, period: .9 });
}, { times: [.5, 1.2] });
TEST('fx.ice.spread', (ctx, t) => {
  _fxt_room(ctx, { floor: '#FF8A3D' }); _fxt_hero(ctx, t, { x: CX, face: 'shock' });
  FX.ice(ctx, t, { kind: 'spread', t0: 0, x: CX, y: FLOOR + 50 * U, r: Math.min(W, H) * .8, squash: FORMAT === 'long' ? .2 : .3 });
  CP.draw(ctx, { id: 'pip', x: CX, y: FLOOR, s: S0, face: 'shock', t });
}, { times: [.04, .12, .3, .8] });
TEST('fx.ice.block', (ctx, t) => {
  _fxt_room(ctx); const x = CX, y = FLOOR;
  CP.draw(ctx, { id: 'pip', x, y, s: S0, face: 'shock', t: Math.min(t, .1) });
  FX.ice(ctx, t, { kind: 'block', t0: 0, x, y: y + 10 * U, w: 330 * U, h: CP.totalHeight('pip', S0) + 60 * U, crackT: .7, breakT: 1.05, floor: y + 10 * U });
}, { times: [.08, .4, .9, 1.15] });
TEST('fx.ice.frost', (ctx, t) => {
  _fxt_room(ctx); _fxt_hero(ctx, t, { x: CX, face: 'worried' });
  FX.ice(ctx, t, { kind: 'frost', t0: 0, dur: 1.2 });
  FX.ice(ctx, t, { kind: 'crystals', t0: .3, x: CX, y: H * .4 });
  FX.ice(ctx, t, { kind: 'crack', t0: .5, x: W * .3, y: H * .3, r: 180 * U });
}, { times: [.2, .45, .8, 1.3] });
TEST('fx.explosion', (ctx, t) => {
  _fxt_out(ctx); _fxt_hero(ctx, t, { x: W * .2, face: 'shock' });
  FX.explosion(ctx, t, { t0: 0, x: W * .62, y: FLOOR - 120 * U });
}, { times: [.03, .12, .3, .6] });
TEST('fx.reward', (ctx, t) => {
  _fxt_out(ctx); _fxt_hero(ctx, t, { x: CX, pose: 'cheer', face: 'grin' });
  FX.reward(ctx, t, { t0: 0, x: W * .3, y: H * .4, text: '+$10', icon: 'cash' });
  FX.reward(ctx, t, { t0: .1, x: W * .7, y: H * .33, text: '+100', icon: 'coin', col: '#FFD23C' });
  FX.reward(ctx, t, { t0: .2, x: W * .45, y: H * .22, text: '+5', icon: 'gem', col: '#3EC9FF' });
}, { times: [.05, .2, .5, .85] });
TEST('fx.coins.pop', (ctx, t) => {
  _fxt_room(ctx); const hd = FX.headOf('pip', CX, FLOOR, S0 * 1.4);
  CP.draw(ctx, { id: 'pip', x: CX, y: FLOOR, s: S0 * 1.4, face: t < .05 ? 'happy' : 'shock', t });
  FX.coins(ctx, t, { kind: 'pop', t0: 0, x: CX, y: hd.cy, tx: W * .85, ty: H * .05, hold: .6 });
  SCREEN(ctx); panel(ctx, W * .72, H * .03, W * .24, H * .04, INK, { r: 99, lw: 4 * U }); FX.icon(ctx, 'coin', W * .76, H * .05, 22 * U);
}, { times: [.03, .15, .5, .8] });
TEST('fx.coins', (ctx, t) => {
  _fxt_room(ctx); _fxt_hero(ctx, t, { x: W * .3, pose: 'cheer', face: 'starry' });
  FX.coins(ctx, t, { kind: 'rain', t0: -1.5, rate: 14, icon: 'hex' });
  FX.coins(ctx, t, { kind: 'burst', t0: 0, x: W * .65, y: FLOOR - 80 * U, floor: FLOOR + 30 * U });
  FX.coins(ctx, t, { kind: 'fly', t0: .1, x: W * .3, y: H * .45, tx: W * .88, ty: H * .05, icon: 'gem', n: 7 });
}, { times: [.08, .3, .55, 1] });
const _fxt_syms = (list) => (ctx, t) => {
  _fxt_room(ctx);
  const lg = FORMAT === 'long';
  list.forEach((k, i) => {
    const c = i % 2, r = Math.floor(i / 2), s = S0 * (lg ? .62 : .95);
    const x = lg ? W * (.14 + .24 * i) : W * (.27 + .46 * c), y = lg ? FLOOR : H * (.5 + .32 * r);
    const id = ['pip', 'mom', 'dad', 'mina', 'leo', 'nana'][i % 6], hd = FX.headOf(id, x, y, s);
    CP.draw(ctx, { id, x, y, s, face: { anger: 'angry', tears: 'cry', zzz: 'sleepy', dizzy: 'dizzy', sweat: 'worried', heart: 'love', hearts: 'love', question: 'shock', skull: 'shock', steam: 'angry', exclaim: 'shock', shock: 'shock' }[k] || 'grin', t });
    FX.symbol(ctx, t, { kind: k, t0: 0, x: hd.x, y: hd.y, s: hd.s, side: c ? -1 : 1 });
    SCREEN(ctx); text(ctx, k, x, y + 34 * U, 34 * U, '#fff', INK, 7 * U, FONT, 800);
  });
};
TEST('fx.symbol.a', _fxt_syms(['heart', 'hearts', 'anger', 'sweat']), { times: [.04, .3, .8] });
TEST('fx.symbol.b', _fxt_syms(['question', 'exclaim', 'zzz', 'sparkles']), { times: [.04, .4, 1.2] });
TEST('fx.symbol.c', _fxt_syms(['bulb', 'music', 'tears', 'steam']), { times: [.06, .5, 1] });
TEST('fx.symbol.d', _fxt_syms(['dizzy', 'skull', 'shock', 'hearts']), { times: [.04, .2, .5] });
TEST('fx.speedLines', (ctx, t) => {
  if (t < 1) { _fxt_room(ctx); FX.speedLines(ctx, t, { kind: 'radial', x: CX, y: H * .45, col: '#FFFFFF' }); _fxt_hero(ctx, t, { x: CX, face: 'shock', s: S0 * 1.2 }); }
  else { FX.speedLines(ctx, t, { kind: 'parallel', bg: '#241E4E', angle: 0, col: '#FFFFFF' }); _fxt_hero(ctx, t, { x: CX, pose: 'run', face: 'grin' }); }
}, { times: [0, .1, 1.05, 1.15] });
TEST('fx.impactFrame', (ctx, t) => {
  _fxt_room(ctx);
  const draw = c => CP.draw(c, { id: 'leo', x: CX, y: FLOOR, s: S0 * 1.2, pose: 'point', face: 'angry', t: 0 });
  draw(ctx);
  if (t < 1) FX.impactFrame(ctx, t, { t0: 0, kind: 'burst', x: CX, y: H * .45 });
  else { FX.impactFrame(ctx, t, { t0: 1, kind: 'invert', x: CX, y: H * .45, draw }); if (t > 1.1) FX.impactStar(ctx, t, { t0: 1.1, x: CX + 120 * U, y: H * .5 }); }
}, { times: [0, .034, 1, 1.034, 1.2, 1.45] });
TEST('fx.trail', (ctx, t) => {
  _fxt_out(ctx);
  const path = tt => [W * .1 + tt * W * .7, FLOOR - 300 * U * Math.sin(Math.PI * clamp(tt))];
  FX.trail(ctx, t, { kind: 'all', path, w: 70 * U, draw: (c, x, y) => CP.draw(c, { id: 'zoe', x, y: y + 150 * U, s: S0 * .7, pose: 'jump', face: 'grin', t: 0 }), tint: '#8FD3FF' });
  const p = path(t); CP.draw(ctx, { id: 'zoe', x: p[0], y: p[1] + 150 * U, s: S0 * .7, pose: 'jump', face: 'grin', t });
  const bp = tt => [W * .9 - tt * W * .8, H * .2 + Math.sin(tt * 8) * 60 * U];
  FX.trail(ctx, t, { kind: 'streak', path: bp, w: 46 * U, col: '#FFFFFF', alpha: .7 });
  const b = bp(t); circle(ctx, b[0], b[1], 26 * U); fillStroke(ctx, PAL.coral, 5 * U);
}, { times: [.2, .5, .8] });
TEST('fx.word', (ctx, t) => {
  _fxt_room(ctx); _fxt_hero(ctx, t, { x: CX, face: 'dizzy' });
  FX.word(ctx, t, { text: 'BONK!', t0: 0, x: W * .3, y: H * .2, burst: true });
  FX.word(ctx, t, { text: 'POOF!', t0: .05, x: W * .7, y: H * .35, style: 'pink', tilt: .12 });
  FX.word(ctx, t, { text: 'WHOOSH', t0: .1, x: W * .45, y: H * .5, style: 'blue', size: 110 * U, hold: .55 });
  FX.word(ctx, t, { text: 'SPLAT!', t0: 0, x: W * .62, y: H * .66, style: 'red', burst: true, tilt: -.2 });
}, { times: [.03, .1, .4, .66] });
TEST('fx.shatter', (ctx, t) => {
  _fxt_room(ctx);
  FX.shatter(ctx, t, .05, c => CP.draw(c, { id: 'pip', x: CX, y: FLOOR, s: S0 * 1.1, face: 'shock', t: 0 }), { id: 'pip', x: CX, y: FLOOR, s: S0 * 1.1 });
  FX.word(ctx, t, { text: 'OOF!', t0: .05, x: CX + 200 * U, y: H * .3, style: 'white', ink: '#B3122E', size: 100 * U });
}, { times: [0, .1, .3, .8] });
TEST('fx.respawnBeam', (ctx, t) => {
  _fxt_out(ctx);
  FX.respawnBeam(ctx, t, { t0: 0, x: CX, y: FLOOR, draw: c => CP.draw(c, { id: 'dad', x: CX, y: FLOOR, s: S0, pose: 'wave', face: 'grin', t }) });
}, { times: [.05, .25, .45, .8] });
TEST('fx.rings', (ctx, t) => {
  _fxt_room(ctx); _fxt_hero(ctx, t, { x: W * .25 });
  FX.rings(ctx, t, { t0: 0, x: W * .65, y: H * .3 });
  FX.rings(ctx, t, { t0: 0, x: W * .65, y: FLOOR, n: 2, col: ['#FFFFFF', '#FF4D6A'], squash: .35, r1: 300 * U, sparkles: false, ticks: '#FFFFFF' });
}, { times: [.03, .12, .25, .42] });
TEST('fx.sunburst', (ctx, t) => {
  FX.sunburst(ctx, t, { bg: '#FFB81C', col: 'rgba(255,240,150,.7)', t0: 0 });
  FX.glow(ctx, t, { x: CX, y: H * .4, r: 300 * U, col: '#FFFFFF', alpha: .6, pulse: 2 });
  _fxt_hero(ctx, t, { x: CX, pose: 'cheer', face: 'starry' });
  FX.word(ctx, t, { text: 'WIN!', t0: .1, x: CX, y: H * .22, style: 'yellow', size: 170 * U, hold: 2 });
}, { times: [.05, .5, 1] });
const _fxt_A = c => { _fxt_room(c, { wall: '#F3D6C2', floor: '#C9A27E' }); CP.draw(c, { id: 'mom', x: CX, y: FLOOR, s: S0, face: 'happy', t: 0 }); };
const _fxt_B = c => { _fxt_room(c, { wall: '#FFE7A3', floor: '#FFC93C' }); panel(c, W * .1, H * .1, W * .8, H * .1, PAL.gold, { gloss: true }); CP.draw(c, { id: 'mom', x: CX, y: FLOOR, s: S0, face: 'starry', pose: 'cheer', t: 0 }); };
for (const st of ['sparkle-wipe', 'pixel', 'tile-flip', 'ripple']) TEST('fx.morph.' + st, (ctx, t) => FX.morph(ctx, t, _fxt_A, _fxt_B, t, { style: st, x: CX, y: H * .5 }), { times: [.25, .5, .75] });
TEST('fx.rewind', (ctx, t) => {
  _fxt_room(ctx); _fxt_hero(ctx, t, { x: CX, face: 'laugh', pose: 'wave' });
  FX.rewind(ctx, t, clamp(t / .2));
}, { times: [.1, .3, .62] });
TEST('fx.splitScreen', (ctx, t) => {
  FX.splitScreen(ctx, c => { _fxt_room(c); CP.draw(c, { id: 'pip', x: W * .25, y: FLOOR, s: S0 * .9, face: 'sad', t }); },
    c => { _fxt_out(c); CP.draw(c, { id: 'pip', x: W * .75, y: FLOOR, s: S0 * .9, face: 'starry', pose: 'cheer', t }); }, { k: clamp(t / .35), t });
}, { times: [.1, .25, 1] });
// performance: heavy frames timed in a loop (logged as [page] lines)
TEST('fx.perf', (ctx, t) => {
  const run = (name, fn, n = 12) => { ctx.getImageData(0, 0, 1, 1); const a = performance.now(); for (let i = 0; i < n; i++) { fn(i); ctx.getImageData(0, 0, 1, 1); } return `${name} ${((performance.now() - a) / n).toFixed(1)}ms`; };
  _fxt_room(ctx);
  const r = [
    run('explosion@.12', i => FX.explosion(ctx, .12 + i * .001, { t0: 0, x: CX, y: H * .5 })),
    run('explosion@.3', i => FX.explosion(ctx, .3 + i * .001, { t0: 0, x: CX, y: H * .5 })),
    run('confetti', i => FX.confetti(ctx, .4, { kind: 'cannons' })),
    run('fire wall', i => FX.fire(ctx, .5 + i * .01, { x: CX, y: H * .5, w: W, size: 200 * U })),
    run('poof', i => FX.poof(ctx, .2, { x: CX, y: H * .5 })),
    run('rewind', i => FX.rewind(ctx, i * .03, 1), 4),
    run('glitch', i => TRANS.glitch(ctx, ..._fxt_AB(), .5), 4),
    run('whip', i => TRANS.whip(ctx, ..._fxt_AB(), .3), 4),
    run('smoke', i => TRANS.smoke(ctx, ..._fxt_AB(), .45), 4),
  ];
  console.log('perf ' + FORMAT + ': ' + r.join(' | '));
  SCREEN(ctx); r.forEach((s, i) => text(ctx, s, CX, H * .2 + i * 60 * U, 40 * U, '#fff', INK, 8 * U, FONT, 800));
}, { times: [0] });
// determinism: a busy frame rendered out of order must match itself pixel for pixel
TEST('fx.determinism', (ctx, t) => {
  const frame = tt => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; _fxt_room(ctx); FX.explosion(ctx, tt, { t0: 0, x: CX, y: H * .4 }); FX.confetti(ctx, tt, { kind: 'cannons' }); FX.fire(ctx, tt, { x: W * .3, y: FLOOR }); FX.smoke(ctx, tt, { x: W * .7, y: FLOOR, rate: 8, dur: 2 }); FX.word(ctx, tt, { text: 'BONK!', t0: .1, x: CX, y: H * .2, burst: true }); FX.symbol(ctx, tt, { kind: 'zzz', t0: 0, x: CX, y: H * .6, s: S0 }); };
  const grab = () => { const d = ctx.getImageData(0, 0, W, H).data; let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) >>> 0; return h; };
  frame(.37); const a = grab(); frame(1.2); frame(.05); frame(.37); const b = grab();
  console.log(`determinism ${FORMAT}: ${a === b ? 'ok' : 'MISMATCH'} (${a} vs ${b})`);
  if (a !== b) console.error('fx determinism mismatch');
}, { times: [0] });
// ---------------- C. transitions ----------------
const _FXT_TRANS = { cut: {}, whip: { dir: 'left' }, zoomThrough: { x: CX + 150 * U, y: FLOOR - 300 * U }, flash: {}, dip: {}, iris: { x: CX, y: FLOOR - 350 * U }, starIris: { x: CX, y: FLOOR - 350 * U },
  wipe: { dir: 'right' }, push: { dir: 'left' }, spin: {}, glitch: {}, pixel: {}, smoke: { x: CX, y: H * .55 }, stitch: { dir: 'right' }, smear: {}, poof: { x: CX, y: H * .55 } };
for (const [name, o] of Object.entries(_FXT_TRANS)) TEST('fx.trans.' + name, (ctx, k) => {
  const [A, B] = _fxt_AB();
  TRANS[name](ctx, A, B, k, o);
  _fxt_lab(ctx, `${name} k=${k} (${TRANS_DUR[name]?.toFixed(2)} s)`);
}, { times: [.2, .5, .8] });
// the whip at every one of its 5 frames (30 fps): picture on every frame, no white, no gap (bible/09 section 4)
TEST('fx.trans.whip.frames', (ctx, k) => {
  const [A, B] = _fxt_AB(); TRANS.whip(ctx, A, B, k, { dir: 'left' });
  const d = ctx.getImageData(0, 0, W, H).data; let white = 0, n = 0;
  for (let i = 0; i < d.length; i += 4 * 211) { n++; if (d[i] > 245 && d[i + 1] > 245 && d[i + 2] > 245) white++; }
  if (white / n > .35) console.error(`whip frame k=${k}: ${(100 * white / n).toFixed(0)} % white`);
  _fxt_lab(ctx, `whip k=${k}  white ${(100 * white / n).toFixed(0)} %`);
}, { times: [.1, .3, .5, .7, .9] });
// no recipe may default to a flash; whips only on the hook-out and the loop (camera_recipes.json)
if (![...document.scripts].some(s => /recipes\.js$/.test(s.getAttribute('src') || ''))) document.write('<script src="../web/recipes.js"><\/script>');
TEST('fx.trans.recipes', (ctx) => {
  _fxt_room(ctx);
  if (typeof RECIPES === 'undefined') { _fxt_lab(ctx, 'recipes.js not loaded'); return; }
  const rows = [];
  for (const [beat, R] of Object.entries(RECIPES)) for (const f of ['short', 'long']) {
    const tr = R[f].transition_out; rows.push(`${beat}.${f}: ${tr}`);
    if (tr === 'flash') console.error(`recipe ${beat}.${f} defaults to flash`);
    if (tr === 'whip' && !/^hook|^loop/.test(beat)) console.error(`recipe ${beat}.${f} whips outside the hook / loop`);
    if (!TRANS[tr]) console.error(`recipe ${beat}.${f}: no TRANS.${tr}`);
  }
  SCREEN(ctx); rows.forEach((r, i) => text(ctx, r, 30 * U, 40 * U + i * (H - 80 * U) / rows.length, Math.min(30 * U, (H - 80 * U) / rows.length * .8), '#fff', INK, 5 * U, FONT, 800, 'left'));
}, { times: [0] });
