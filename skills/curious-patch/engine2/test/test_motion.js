// character engine tests: articulation, IK gestures, head turn / eyes / blink / visemes, walk, run,
// jump, fall, sit, turn, personality idles, hand-held props
function _mbg(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#FFF3E0'); g.addColorStop(.78, '#FBE3C2'); g.addColorStop(.78, '#D9A877'); g.addColorStop(1, '#C88A56');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,.08)'; for (let x = 0; x < W; x += 140 * U) ctx.fillRect(x, H * .78, 3 * U, H * .22);
}
const _box = (ctx, w) => { panel(ctx, -w * .9, -w * .6, w * 1.8, w * 1.3, '#FFC62E', { r: w * .15, lw: 4 * U, gloss: true }); text(ctx, '?', 0, 0, w, '#fff', INK, 6 * U, LUCKY, 400); };
const _phone = (ctx, w) => { ctx.save(); ctx.rotate(-.2); panel(ctx, -w * .45, -w * 1.05, w * .9, w * 1.5, '#2E2B4A', { r: w * .15, lw: 4 * U }); panel(ctx, -w * .36, -w * .95, w * .72, w * 1.25, '#7CF7FF', { r: w * .08, lw: 0 }); ctx.restore(); };

TEST('motion.gestures', (ctx, t) => {
  _mbg(ctx);
  const clips = ['idle', 'cheeks', 'facepalm', 'think', 'cross', 'hips', 'carry', 'typing', 'hug', 'cry', 'reach', 'shrug'];
  const cols = FORMAT === 'long' ? 6 : 4, rows = Math.ceil(clips.length / cols), cw = W / cols, ch = H / rows, s = Math.min(cw * .32, ch * .23);
  clips.forEach((c, i) => {
    const x = cw * (i % cols + .5), y = ch * (Math.floor(i / cols) + .86);
    const p = c === 'reach' ? { target: [x + s * 1.4, y - s * 2.2] } : {};
    const a = ACT.make(i % 2 ? 'mom' : 'pip', { x, y, s, face: c === 'cry' ? 'cry' : c === 'cheeks' ? 'shock' : 'grin', do: [[0, c, p]], hold: c === 'carry' ? { hand: 'R', draw: (cx, w) => { cx.translate(-w * 1.1, -w * .2); _box(cx, w); }, front: true } : null });
    ACT.draw(ctx, a, t, t);
    if (c === 'reach') { ctx.fillStyle = '#FF3B5C'; circle(ctx, p.target[0], p.target[1], 10 * U); ctx.fill(); }
    text(ctx, c, x, y + 40 * U, 34 * U, '#5A4A5E', INK, 0, UIF, 700);
  });
}, { times: [.5] });

TEST('motion.head', (ctx, t) => {
  _mbg(ctx);
  const items = [['turn -1', { headTurn: -1 }], ['turn -.5', { headTurn: -.5 }], ['turn 0', {}], ['turn .5', { headTurn: .5 }], ['turn 1', { headTurn: 1 }],
    ['nod down', { headNod: .8 }], ['tilt', { headTilt: .25 }], ['look L', { look: [-1, 0] }], ['look up R', { look: [1, -1] }], ['blink .5', { blink: .5 }],
    ['blink 1', { blink: 1 }], ['say a', { mouth: 'a' }], ['say e', { mouth: 'e' }], ['say o', { mouth: 'o' }], ['say m', { mouth: 'm' }]];
  const cols = 5, rows = 3, cw = W / cols, ch = H / rows, s = Math.min(cw * .55, ch * .3);
  items.forEach(([lab, o], i) => {
    const id = i < 5 ? 'dad' : i < 10 ? 'pip' : 'mom';
    const x = cw * (i % cols + .5), y = ch * (Math.floor(i / cols) + .97) + s * 1.1;
    ctx.save(); ctx.beginPath(); ctx.rect(cw * (i % cols) + 4, ch * Math.floor(i / cols) + 4, cw - 8, ch - 8); ctx.clip();
    CP.draw(ctx, Object.assign({ id, x, y, s, pose: 'idle', face: 'happy', t }, o));
    ctx.restore();
    text(ctx, lab, x, ch * Math.floor(i / cols) + 40 * U, 32 * U, '#5A4A5E', INK, 0, UIF, 700);
  });
}, { times: [0] });

// a strip of one clip over time: n frames side by side
function _strip(ctx, id, clip, p, times, o = {}) {
  _mbg(ctx);
  const n = times.length, cw = W / n, s = o.s || Math.min(cw * .5, H * .11);
  times.forEach((tt, i) => {
    const x0 = cw * (i + .5);
    const a = ACT.make(id, Object.assign({ x: x0 - (p.to !== undefined ? 0 : 0), y: FLOOR, s, face: o.face || 'grin', do: [[0, clip, Object.assign({}, p, p.to !== undefined ? { to: x0 + (p.to) } : {})]] }, o.spec || {}));
    ctx.save(); ctx.beginPath(); ctx.rect(cw * i, 0, cw, H); ctx.clip();
    ACT.draw(ctx, a, tt, tt);
    ctx.restore();
    text(ctx, tt.toFixed(2) + 's', x0, FLOOR + 60 * U, 30 * U, '#5A4A5E', INK, 0, UIF, 700);
  });
  text(ctx, `${id} ${clip}`, CX, 80 * U, 50 * U, '#2A1F24', '#fff', 8 * U, TITLE, 400);
}
TEST('motion.walk', ctx => _strip(ctx, 'pip', 'walk', { to: 0, dur: 2 }, [0, .07, .14, .21, .28, .35, .42, .49]), { times: [0] });
TEST('motion.walkDad', ctx => _strip(ctx, 'dad', 'walk', { to: 0, dur: 2 }, [0, .09, .18, .27, .36, .45, .54, .63]), { times: [0] });
TEST('motion.run', ctx => _strip(ctx, 'leo', 'run', { to: 0, dur: 2 }, [0, .05, .1, .15, .2, .25, .3, .35]), { times: [0] });
TEST('motion.jump', ctx => _strip(ctx, 'pip', 'jump', { h: 220 * U }, [0, .06, .12, .25, .42, .6, .74, .8, .9]), { times: [0] });
TEST('motion.fall', ctx => _strip(ctx, 'dad', 'fall', {}, [0, .15, .3, .42, .5, .8], { face: 'shock' }), { times: [0] });
TEST('motion.sit', ctx => _strip(ctx, 'mom', 'sit', {}, [0, .1, .2, .3, .5]), { times: [0] });
TEST('motion.turn', ctx => _strip(ctx, 'mina', 'turn', { to: -1 }, [0, .06, .12, .18, .26, .4]), { times: [0] });
TEST('motion.recoil', ctx => _strip(ctx, 'leo', 'recoil', { dir: -1 }, [0, .05, .1, .2, .3, .45]), { times: [0] });
TEST('motion.dance', ctx => _strip(ctx, 'dad', 'dance', {}, [0, .12, .25, .37, .5, .62]), { times: [0] });

// v7 acting layers: emotion beats (body roll ~7 deg + head ~14 deg), sentence beats, shock hands, lip rate
TEST('motion.emote', (ctx, t) => {
  _mbg(ctx);
  const faces = ['happy', 'worried', 'smug', 'sad', 'laugh', 'angry', 'shock', 'love'];
  const cols = FORMAT === 'long' ? 8 : 4, rows = Math.ceil(faces.length / cols), cw = W / cols, ch = H * .8 / rows, s = Math.min(cw * .42, ch * .24);
  faces.forEach((f, i) => {
    const x = cw * (i % cols + .5), y = H * .1 + ch * (Math.floor(i / cols) + .9);
    const a = ACT.make(i % 2 ? 'dad' : 'mom', { x, y, s, face: f, do: [[0, 'idle']], seed: i * 1.7 });
    ACT.draw(ctx, a, t, t);
    const o = ACT.eval(a, t, t).opts;
    text(ctx, `${f}  ${(o.lean * 57.3).toFixed(0)}/${((o.lean + o.headTilt) * 57.3).toFixed(0)} deg`, x, y + 36 * U, 26 * U, '#5A4A5E', INK, 0, UIF, 700);
  });
  text(ctx, 'emotion beats: body roll / head roll', CX, 70 * U, 44 * U, '#2A1F24', '#fff', 6 * U, TITLE, 400);
}, { times: [1] });
TEST('motion.beats', ctx => {
  // Mom idles and speaks two sentences (0.2-1.6 s, 2.0-4.6 s): every sentence (or 1.7 s) snaps to a new gesture
  const times = [0, .3, .9, 1.7, 2.1, 2.6, 3.4, 4.2];
  _strip(ctx, 'mom', 'idle', {}, times, { face: 'grin', spec: { speaks: [[.2, 1.6], [2.0, 4.6]], seed: 3 } });
}, { times: [0] });
TEST('motion.shockReact', ctx => {
  _strip(ctx, 'pip', 'idle', {}, [0, .3, .36, .42, .6, 1.2, 1.9, 2.2], { face: 'happy', spec: { faces: [[0, 'happy'], [.3, 'shock']] } });
}, { times: [0] });
TEST('motion.lips', ctx => {
  // mouth shapes over 1.2 s of talking, 3 frames apart: worried Dad keeps worried mouths, Mom happy ones
  _mbg(ctx);
  const n = FORMAT === 'long' ? 12 : 6, cw = W / n, s = Math.min(cw * .8, 260 * U);
  [['dad', 'worried'], ['mom', 'happy'], ['pip', 'angry']].forEach(([id, face], r) => {
    const spec = ACT.make(id, { face, speaks: [[0, 9]], seed: 2 });
    let changes = 0, last = null;
    for (let f = 0; f < FPS; f++) { const m = ACT.mouthAt(spec, f / FPS, face); if (m !== last) changes++; last = m; }
    for (let i = 0; i < n; i++) {
      const tt = i * 3 / FPS, m = ACT.mouthAt(spec, tt, face), x = cw * (i + .5), yH = H * (.25 + r * .26);
      const g = CP.metrics(id, s);
      ctx.save(); ctx.beginPath(); ctx.rect(cw * i + 2, yH - s * .75, cw - 4, s * 1.3); ctx.clip();
      CP.draw(ctx, { id, x, y: yH - (g.hY + g.hh * .5), s, pose: 'idle', face, mouth: m, t: tt });
      ctx.restore();
      text(ctx, m, x, yH + s * .62, 26 * U, '#5A4A5E', INK, 0, UIF, 700);
    }
    text(ctx, `${id} ${face}: ${changes} mouth changes / s`, CX, H * (.1 + r * .26), 34 * U, '#2A1F24', '#fff', 5 * U, UIF, 700);
  });
}, { times: [0] });

TEST('motion.idles', (ctx, t) => {
  _mbg(ctx);
  const ids = ['pops', 'nana', 'dad', 'pip', 'bean', 'mina', 'mom', 'leo', 'bloom', 'zoe', 'hollow', 'noob'];
  const half = Math.ceil(ids.length / 2);
  ids.forEach((id, i) => {
    const row = i < half ? 0 : 1, k = row ? i - half : i, n = row ? ids.length - half : half;
    const x = W * (k + .5) / n, y = row ? FLOOR : FLOOR - H * .38, s = Math.min(W / n * .42, H * .1);
    const a = ACT.make(id, { x, y, s, face: 'happy', look: [CX, H * .3], do: [[0, 'idle']] });
    ACT.draw(ctx, a, t, t);
  });
}, { times: [0, 1.3] });

// two actors talking to each other: eyes track the other, mouths from (synthetic) lip sync
TEST('motion.talk', (ctx, t) => {
  _mbg(ctx);
  const s = FORMAT === 'long' ? 190 * U : 170 * U;
  const mom = ACT.make('mom', { x: CX - W * .2, y: FLOOR, s, face: 'grin', look: 'pip', speaks: [[0, 9]], do: [[0, 'talk']] });
  const pip = ACT.make('pip', { x: CX + W * .2, y: FLOOR, s, face: 'happy', look: 'mom', do: [[0, 'idle']], hold: { hand: 'R', draw: (c, w) => _phone(c, w) } });
  ACT.drawAll(ctx, [mom, pip], t, t);
  const cam = CAM.frame(ACT.anchor('mom', mom.x, mom.y, s), 'MS');
  text(ctx, `MS cam z=${cam.z.toFixed(2)}`, CX, 70 * U, 40 * U, '#2A1F24', '#fff', 6 * U, TITLE, 400);
}, { times: [.2, .33, .47, 1.2] });
