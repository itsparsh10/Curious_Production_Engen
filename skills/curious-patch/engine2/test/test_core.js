// core + camera sheets. The core filter loads only core, cast, motion and cam: the camera tests need real sets and
// SCENE, so the missing modules are added here (parser-time script tags, before the next test file runs).
(function () {
  const have = new Set([...document.scripts].map(s => (s.getAttribute('src') || '').split('/').pop()));
  for (const m of ['light.js', 'sets_base.js', 'sets_home.js', 'sets_world.js', 'fx.js', 'ui.js', 'recipes.js', 'direct.js', 'stage.js'])
    if (!have.has(m)) document.write(`<script src="../web/${m}"><\/script>`);
})();
TEST('core.smoke', (ctx, t) => {
  ctx.fillStyle = PAL.cream; ctx.fillRect(0, 0, W, H);
  panel(ctx, W * .1, H * .1, W * .8, H * .2, PAL.cobalt, { gloss: true });
  text(ctx, `core ${FORMAT} ${W}x${H} t=${t}`, CX, H * .2, 60 * U, '#fff', INK, 12 * U, FONT, 900);
  CP.draw(ctx, { id: 'pip', x: CX - 200 * U, y: H * .85, s: 220 * U, pose: 'wave', face: 'grin', t });
  CP.draw(ctx, { id: 'dad', x: CX + 200 * U, y: H * .85, s: 220 * U, pose: 'idle', face: 'happy', t });
}, { times: [0, 1] });

// ---------- camera: framing sizes, angles, headroom at peak zoom, the opening ----------
const _tc_SETS = { livingRoom: ['center', 'left'], patchPark: ['c', 'r'], obby: ['c', 'r'] };
// two characters on a real set: pip (framed) and mom next to him
function _tc_cast(set) {
  const S = SPOTS(set), [a, b] = _tc_SETS[set], pa = S[a] || [CX, FLOOR], pb = S[b] || [CX + 300 * U, FLOOR];
  const far = Math.abs(pb[0] - pa[0]) < 200 * U ? [pa[0] + 330 * U, pb[1]] : pb;
  return [ACT.make('pip', { x: pa[0], y: pa[1], face: 'grin', look: [pa[0], pa[1] - 2000 * U], do: [[0, 'wave']] }),
          ACT.make('mom', { x: far[0], y: far[1], face: 'happy', look: 'pip', do: [[0, 'hips']] })];
}
// measured guides over a frame: eye line, head top, 3 % headroom line, head width as a fraction of W
function _tc_guides(ctx, fx, id, label) {
  const cam = fx.cam, a = fx.anchors[id]; SCREEN(ctx);
  const [hx, hy] = toView(cam, a.headX, a.headY + a.headW * .05), top = toView(cam, a.headX, a.y - a.height)[1];
  const hw = a.headW * cam.z * (cam.key ? CAM.keyMag(cam.key, hy) : 1) / W;
  ctx.save(); ctx.setLineDash([18 * U, 12 * U]); ctx.lineWidth = 4 * U;
  ctx.strokeStyle = '#FF3DA5'; ctx.beginPath(); ctx.moveTo(0, hy); ctx.lineTo(W, hy); ctx.stroke();
  ctx.strokeStyle = '#2ED3E6'; ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(W, top); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.setLineDash([6 * U, 10 * U]); ctx.beginPath(); ctx.moveTo(0, H * .03); ctx.lineTo(W, H * .03); ctx.stroke();
  ctx.restore();
  const s = 30 * U, y0 = H - (FORMAT === 'long' ? 150 : 210) * U;
  ctx.fillStyle = 'rgba(20,16,30,.72)'; ctx.fillRect(0, y0 - s * 1.2, W, s * 3.6);
  text(ctx, label, 24 * U, y0, s * 1.15, '#FFD34D', INK, 0, FONT, 900, 'left');
  text(ctx, `head ${hw.toFixed(3)} W   eye ${(hy / H).toFixed(2)} H   head top ${(top / H).toFixed(3)} H   ${FORMAT} ${W}x${H}`, 24 * U, y0 + s * 1.3, s * .85, '#FFFFFF', INK, 0, FONT, 700, 'left');
}
TEST('core.cam.framing', (ctx, i) => {
  const size = _SIZES[i], actors = _tc_cast('livingRoom');
  const fx = SCENE(ctx, 0, 0, { set: 'livingRoom', actors, cam: { on: 'pip', size }, style: { push: false, float: false, settle: 0 } });
  _tc_guides(ctx, fx, 'pip', `${size}  eye level`);
}, { times: [0, 1, 2, 3, 4, 5, 6] });
// every set x every angle on the MS two-shot (index = set * 3 + angle)
TEST('core.cam.angles', (ctx, i) => {
  const set = Object.keys(_tc_SETS)[Math.floor(i / 3)], angle = ['eye', 'high', 'low'][i % 3], actors = _tc_cast(set);
  const fx = SCENE(ctx, 0, 0, { set, actors, cam: { on: 'pip', size: set === 'livingRoom' ? 'MS' : 'WS', angle }, style: { push: false, float: false, settle: 0 } });
  _tc_guides(ctx, fx, 'pip', `${set}  ${set === 'livingRoom' ? 'MS' : 'WS'}  ${angle}`);
}, { times: [0, 1, 2, 3, 4, 5, 6, 7, 8] });
// the same sizes at the peak zoom a shot may reach (push + punch + settle = CAMNORM.zMax about the eyes)
TEST('core.cam.peak', (ctx, i) => {
  const size = ['CU', 'MCU', 'MS', 'WS'][i], actors = _tc_cast('livingRoom');
  const fx = SCENE(ctx, 0, 0, { set: 'livingRoom', actors, cam: (lt, A) => { const c = CAM.frame(A.pip, size); return Object.assign(CAM.push(c, 1, Math.log(CAMNORM.zMax)), {}); }, camRaw: true });
  _tc_guides(ctx, fx, 'pip', `${size}  at peak zoom x${CAMNORM.zMax}`);
}, { times: [0, 1, 2, 3] });
// two-shot (the dialogue default) at eye level, high and low
TEST('core.cam.twoShot', (ctx, i) => {
  const angle = ['eye', 'high', 'low'][i], actors = _tc_cast('livingRoom');
  const fx = SCENE(ctx, 0, 0, Object.assign({ set: 'livingRoom', actors, style: { push: false, float: false, settle: 0 } }, { cam: { on: ['pip', 'mom'], size: 'MS', angle } }));
  _tc_guides(ctx, fx, 'mom', `two-shot MS  ${angle}`);
}, { times: [0, 1, 2] });
// OPENING(): the helper's shots at their measured times (short: hero, word, proof, face; long: one held push)
TEST('core.cam.opening', (ctx, t) => {
  const LR = SPOTS('livingRoom'), PK = SPOTS('patchPark');
  const kid = (o = {}) => ACT.make('pip', Object.assign({ x: LR.center[0], y: LR.center[1], face: 'grin', do: [[0, 'run', { to: LR.center[0] + 200 * U, dur: 1.2 }]] }, o));
  const S = OPENING({
    t0: 0, t1: FORMAT === 'long' ? 4 : 3,
    hero: { set: 'livingRoom', actors: [kid()], on: 'pip' },
    wordShot: { set: 'livingRoom', actors: [kid({ face: 'shock', do: [[0, 'cheeks']] })], on: 'pip' },
    proofShot: { set: 'patchPark', actors: [ACT.make('pip', { x: PK.c[0], y: PK.c[1], face: 'starry', do: [[0, 'cheer']] })], on: 'pip', size: 'WS', angle: 'high' },
    faceShot: { set: 'livingRoom', actors: [kid({ face: 'starry', do: [[0, 'idle']] }), ACT.make('mom', { x: LR.left[0], y: LR.left[1], face: 'smug', do: [[0, 'hips']] })], on: 'pip' },
  });
  const s = S.find(x => t >= x.start && t < x.end) || S[S.length - 1], fx = s.draw(ctx, t - s.start, t, {});
  _tc_guides(ctx, fx, 'pip', `OPENING ${S.indexOf(s) + 1}/${S.length} ${s.beat}  t=${t}  tr=${s.tr}`);
}, { times: FORMAT === 'long' ? [.2, 2, 3.8] : [.3, 1.0, 1.4, 2.3] });
// cost of the keystone and of a graded SCENE with the cast light (ms per call, logged and drawn)
TEST('core.cam.perf', (ctx) => {
  const tiny = document.createElement('canvas'); tiny.width = tiny.height = 1; const tx = tiny.getContext('2d', { willReadFrequently: true });
  const flush = () => { tx.drawImage(ctx.canvas, 0, 0, 1, 1); tx.getImageData(0, 0, 1, 1); };
  const med = (fn, n = 9) => { const ts = []; for (let i = 0; i < n; i++) { const a = performance.now(); fn(); flush(); ts.push(performance.now() - a); } ts.sort((a, b) => a - b); return ts[n >> 1]; };
  const actors = _tc_cast('obby');
  const base = med(() => SCENE(ctx, 0, 0, { set: 'obby', actors, cam: { on: 'pip', size: 'WS' } }));
  const keyed = med(() => SCENE(ctx, 0, 0, { set: 'obby', actors, cam: { on: 'pip', size: 'WS', angle: 'high' } }));
  const ks = med(() => CAM.keystone(ctx, -15, CY));
  const graded = med(() => SCENE(ctx, 0, 0, { set: 'obby', actors, cam: { on: 'pip', size: 'WS' }, light: { look: 'danger', k: .7 }, castLight: 'graded' }));
  const mild = med(() => SCENE(ctx, 0, 0, { set: 'obby', actors, cam: { on: 'pip', size: 'WS' }, light: { look: 'danger', k: .7 } }));
  const rows = [`SCENE obby WS eye ${base.toFixed(1)} ms`, `SCENE obby WS high ${keyed.toFixed(1)} ms`, `CAM.keystone alone ${ks.toFixed(1)} ms`,
    `SCENE + danger (old full grade) ${graded.toFixed(1)} ms`, `SCENE + danger (cast light) ${mild.toFixed(1)} ms`];
  console.log('perf ' + FORMAT + ': ' + rows.join(' | '));
  SCREEN(ctx); ctx.fillStyle = 'rgba(20,16,30,.8)'; ctx.fillRect(0, 0, W, H * .4);
  rows.forEach((r, i) => text(ctx, r, 40 * U, 80 * U + i * 60 * U, 40 * U, '#fff', INK, 0, FONT, 800, 'left'));
}, { times: [0] });
