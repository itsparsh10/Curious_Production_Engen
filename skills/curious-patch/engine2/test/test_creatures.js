// Creature concept sheets and motion checks (V11). Run from engine2/:
//   NODE_PATH=../../../kit/node_modules node tools/test.js creatures. --format short   (and --format long)
// Each sheet shows a creature next to Pip at story scale, so silhouette, size and readability are judged against the cast.
const _CR_BG = (ctx, col) => { ctx.fillStyle = col || '#FFF6E8'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#E9DCC7'; ctx.fillRect(0, FLOOR, W, H - FLOOR); ctx.strokeStyle = '#D8C8AE'; ctx.lineWidth = 3 * U; ctx.beginPath(); ctx.moveTo(0, FLOOR); ctx.lineTo(W, FLOOR); ctx.stroke(); };
const _CR_LABEL = (ctx, s, x, y) => { text(ctx, s, x, y, 34 * U, '#2A1F24', null, 0, UIF, 700, 'center'); };
// 1. the four creatures awake, side by side with Pip for scale
TEST('creatures.lineup', (ctx, t) => {
  _CR_BG(ctx); const cam = CAM.base({ x: CX, y: FLOOR - 300 * U, z: FORMAT === 'long' ? 1.25 : 1.0 }); applyCam(ctx, cam, 1);
  const y = FLOOR, LONG = FORMAT === 'long', xs = LONG ? [.12, .3, .47, .66, .86] : [.12, .32, .52, .72, .9];
  CP.draw(ctx, { id: 'pip', x: W * xs[0], y, s: S0 * (LONG ? 1 : .8), face: 'curious', t });
  const specs = [['cracker', 90], ['popcorn', 52], ['sandwich', LONG ? 210 : 150], ['strawberry', 70]].map(([type, s], i) =>
    CREATURE.make(type, { x: W * xs[i + 1], y, s: s * U, seed: i + 2, do: [[0, 'idle']], faces: [[0, ['grin', 'happy', 'sleepy', 'shock'][i]]] }));
  specs.forEach(sp => CREATURE.draw(ctx, sp, t));
  SCREEN(ctx); ['Pip', 'cracker', 'popcorn', 'tower sandwich', 'strawberry'].forEach((n, i) => _CR_LABEL(ctx, n, W * xs[i], FLOOR + 60 * U));
}, { times: [0, 1.3], format: 'both' });
// 2. from object to creature: dormant, stitch, wake (one creature per row of time)
for (const type of ['cracker', 'popcorn', 'sandwich', 'strawberry']) TEST(`creatures.wake.${type}`, (ctx, t) => {
  _CR_BG(ctx, '#F4F0FF'); const cam = CAM.base({ x: CX, y: FLOOR - 220 * U, z: FORMAT === 'long' ? 1.6 : 2.0 }); applyCam(ctx, cam, 1);
  const s = { cracker: 150, popcorn: 120, sandwich: 230, strawberry: 140 }[type] * U;
  const sp = CREATURE.make(type, { x: CX, y: FLOOR, s, seed: 5, do: [[0, 'dormant'], [1.0, 'wake', { dur: .7 }], [1.8, 'react', { kind: 'cheer', dur: .8 }]], faces: [[0, 'happy'], [1.05, 'shock'], [1.6, 'grin']] });
  CREATURE.draw(ctx, sp, t);
  CREATURE.stitch(ctx, sp, t, .15, .85, { from: [CX - s * 1.4, FLOOR - s * 1.1] });
  SCREEN(ctx); _CR_LABEL(ctx, `${type} t=${t}`, CX, H * .12);
}, { times: [0, .5, 1.0, 1.3, 2.2], format: 'both' });
// 3. locomotion: each gait across the frame (feet planted: the trace below checks it numerically)
for (const type of ['cracker', 'popcorn', 'sandwich', 'strawberry']) TEST(`creatures.move.${type}`, (ctx, t) => {
  _CR_BG(ctx, '#EFF7F2'); const cam = CAM.base({ x: CX, y: FLOOR - 200 * U, z: FORMAT === 'long' ? 1.1 : 1.0 }); applyCam(ctx, cam, 1);
  const s = { cracker: 110, popcorn: 70, sandwich: 190, strawberry: 100 }[type] * U;
  const sp = CREATURE.make(type, { x: W * .2, y: FLOOR, s, seed: 3, do: [[0, 'idle'], [.2, type === 'popcorn' ? 'hop' : 'walk', { to: W * .8 }]], faces: [[0, 'happy']] });
  // ghost trail: earlier poses, faint, so one still shows the gait
  for (const g of [.25, .5, .75]) { ctx.save(); ctx.globalAlpha = .18; CREATURE.draw(ctx, sp, t * g, { shadow: false }); ctx.restore(); }
  CREATURE.draw(ctx, sp, t);
  SCREEN(ctx); _CR_LABEL(ctx, `${type} ${CREATURE.TYPES[type].gait} t=${t}`, CX, H * .12);
}, { times: [.6, 1.2, 2.0], format: 'both' });
// 4. faces
TEST('creatures.faces', (ctx, t) => {
  _CR_BG(ctx); const cam = CAM.base(); applyCam(ctx, cam, 1);
  const faces = ['happy', 'grin', 'shock', 'scared', 'sleepy', 'smug', 'worried', 'cheer'], LONG = FORMAT === 'long';
  faces.forEach((f, i) => { const col = i % 4, row = Math.floor(i / 4), x = W * (.15 + col * .233), y = LONG ? H * (.48 + row * .38) : H * (.45 + row * .3);
    CREATURE.draw(ctx, CREATURE.make('cracker', { x, y, s: (LONG ? 150 : 170) * U, seed: i, do: [[0, 'idle']], faces: [[0, f]] }), 0);
    SCREEN(ctx); _CR_LABEL(ctx, f, x, y + 50 * U); applyCam(ctx, cam, 1); });
}, { times: [0], format: 'both' });
// 5. a popcorn swarm pouring off a counter
TEST('creatures.swarm', (ctx, t) => {
  _CR_BG(ctx, '#FFF3E6'); const cam = CAM.base(); applyCam(ctx, cam, 1);
  const sw = CREATURE.swarm({ type: 'popcorn', n: 30, seed: 9, x0: W * .1, x1: W * .9, y: FLOOR, s: 38 * U, t0: .1, stagger: .8, from: [W * .5, FLOOR - 260 * U], spread: 80 * U, depth: 40 * U });
  sw.sort((a, b) => a.y - b.y).forEach(sp => CREATURE.draw(ctx, sp, t));
}, { times: [0, .5, 1.0, 1.8], format: 'both' });
// 6. a numeric planted-foot check, drawn as a pass/fail label: a planted foot moves < 1 px between frames
TEST('creatures.feet', (ctx, t) => {
  _CR_BG(ctx, '#FFFFFF'); const out = [];
  for (const type of ['cracker', 'sandwich']) {
    const sp = CREATURE.make(type, { x: W * .2, y: FLOOR, s: 120 * U, seed: 3, do: [[0, 'idle'], [.2, 'walk', { to: W * .8 }]] });
    let worst = 0, prev = null;
    for (let f = 0; f < 120; f++) { const e = CREATURE.eval(sp, f / FPS);
      if (prev) for (let k = 0; k < 2; k++) if (e.feet[k][2] === 0 && prev.feet[k][2] === 0 && e.moving) worst = Math.max(worst, Math.abs(e.feet[k][0] - prev.feet[k][0]));
      prev = e; }
    out.push(`${type}: planted-foot drift ${worst.toFixed(2)} px ${worst < 1 ? 'PASS' : 'FAIL'}`);
    window.__CREATURE_FEET = (window.__CREATURE_FEET || {}); window.__CREATURE_FEET[type] = worst;
  }
  SCREEN(ctx); out.forEach((s, i) => text(ctx, s, CX, H * (.4 + i * .08), 44 * U, s.endsWith('PASS') ? '#14794A' : '#B4232F', null, 0, UIF, 700, 'center'));
}, { times: [0], format: 'both' });
