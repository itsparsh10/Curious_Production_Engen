// Tests for sets_world.js: every game-world set (default, night, a state change mid-way, cast on spots at S0),
// a 300-avatar crowd speed test and the giant sky-face shot.
(function () {
  const S = S0;
  const cast = (ctx, cam, R, list, t) => {
    applyCam(ctx, cam, 1);
    for (const [id, spot, pose, face, flip] of list) { const p = R.spots[spot]; if (p) CP.draw(ctx, { id, x: p[0], y: p[1], s: S, pose, face, t, flip }); }
  };
  // run(name, set, options | t => options, cast list, camera fn, times)
  const run = (name, set, o, list, camFn, times = [0, 1]) => TEST('sets_world.' + name, (ctx, t) => {
    const cam = camFn ? camFn(t) : CAM.base();
    ctx.getImageData(0, 0, 1, 1);
    const t0 = performance.now();
    const R = SETS[set](ctx, cam, t, typeof o === 'function' ? o(t) : o);
    ctx.getImageData(0, 0, 1, 1);
    const t1 = performance.now();
    cast(ctx, cam, R, list || [], t);
    R.fg(ctx);
    if (t === times[0]) console.log(`${name} ${FORMAT} set ${(t1 - t0).toFixed(1)} ms`);
  }, { times });
  const trio = [['pip', 'l', 'wave', 'grin'], ['mina', 'c', 'cheer', 'happy'], ['dad', 'r', 'point', 'smile', true]];

  // ---- patchPark ----
  run('patchPark.default', 'patchPark', {}, trio);
  run('patchPark.night', 'patchPark', { time: 'night', spawn: 1 }, [['pip', 'c', 'cheer', 'starry'], ['mom', 'r', 'hips', 'smug', true]]);
  run('patchPark.evening.crowd', 'patchPark', { time: 'evening', crowd: { n: 140, mood: 'jump', nameplates: .3 } }, [['pip', 'c', 'cheer', 'laugh']]);
  run('patchPark.break', 'patchPark', t => ({ break: .35 + t * .4 }), [['pip', 'l', 'shrug', 'shock'], ['dad', 'r', 'hips', 'worried']]);
  run('patchPark.glitch', 'patchPark', { glitch: .7, time: 'evening' }, [['pip', 'c', 'think', 'dizzy']]);
  run('patchPark.doors.zoomout', 'patchPark', t => ({ doors: t * .8 }), trio, t => CAM.base({ z: .7, x: CX + t * 200 * U }));
  run('patchPark.closeup.dof', 'patchPark', { time: 'morning' }, [['mina', 'c', 'wave', 'grin']], t => CAM.base({ z: 2.1, x: CX, y: FLOOR - 380 * U, dof: 12 * U }));

  // ---- obby ----
  run('obby.default', 'obby', {}, [['pip', 'l', 'point', 'grin'], ['leo', 'c', 'jump', 'laugh'], ['bean', 'r', 'cheer', 'happy']]);
  run('obby.night.void', 'obby', { time: 'night', below: 'void' }, [['pip', 'c', 'think', 'worried']]);
  run('obby.water.break', 'obby', t => ({ below: 'water', break: .4 + t * .35, time: 'morning' }), [['pip', 'l', 'shrug', 'shock'], ['zoe', 'r', 'run', 'worried']]);
  run('obby.pan.glitch', 'obby', { glitch: .5 }, [['noob', 'c', 'idle', 'blank']], t => CAM.base({ x: CX + 300 * U * t, z: .85 }));

  // ---- lava ----
  run('lava.default', 'lava', { level: .25 }, [['pip', 'l', 'point', 'shock'], ['mom', 'c', 'hips', 'angry'], ['dad', 'high2', 'cheer', 'grin']]);
  run('lava.night', 'lava', { time: 'night', level: .5 }, [['pip', 'c', 'think', 'worried']]);
  run('lava.rise', 'lava', t => ({ level: t }), [['pip', 'c', 'shrug', 'shock'], ['leo', 'high1', 'cheer', 'laugh']]);
  run('lava.freeze', 'lava', t => ({ level: .5, freeze: .35 + t * .6 }), [['pip', 'l', 'cheer', 'starry'], ['mom', 'r', 'cross', 'smug', true]]);

  // ---- tycoon ----
  run('tycoon.default', 'tycoon', { cash: 12450 }, [['pip', 'btn0', 'point', 'grin'], ['dad', 'c', 'cheer', 'happy'], ['mina', 'btn1', 'wave', 'smile']]);
  run('tycoon.night', 'tycoon', { time: 'night', item: 'pizza' }, [['dad', 'c', 'hips', 'smug']]);
  run('tycoon.build', 'tycoon', t => ({ build: .25 + t * .55, item: 'gem', press: 0 }), [['pip', 'btn0', 'jump', 'laugh'], ['nana', 'r', 'wave', 'happy']]);
  run('tycoon.break', 'tycoon', t => ({ break: .45 + t * .4, time: 'evening' }), [['pip', 'c', 'shrug', 'shock']]);

  // ---- hatchArena ----
  run('hatchArena.default', 'hatchArena', { crowd: 90 }, [['pip', 'l', 'point', 'starry'], ['mina', 'r', 'cheer', 'love', true]]);
  run('hatchArena.night.cosmic', 'hatchArena', { time: 'night', egg: '#C79BFF', glow: 1, crowd: { n: 120, mood: 'jump' } }, [['pip', 'c', 'cheer', 'starry']]);
  run('hatchArena.hatching', 'hatchArena', t => ({ egg: '#FFC86B', glow: .4 + t * .6, wobble: 1, crack: t, timer: 3 - t * 3 }), [['pip', 'l', 'think', 'worried'], ['pops', 'r', 'idle', 'shock', true]]);

  // ---- voidServer ----
  run('voidServer.default', 'voidServer', {}, [['pip', 'c', 'think', 'sad']]);
  run('voidServer.lonely', 'voidServer', { lonely: true }, [['pip', 'c', 'idle', 'cry']]);
  run('voidServer.glitch', 'voidServer', t => ({ glitch: .3 + t * .5 }), [['pip', 'l', 'shrug', 'dizzy'], ['hollow', 'r', 'idle', 'blank']]);

  // ---- skyIsland ----
  run('skyIsland.default', 'skyIsland', {}, trio);
  run('skyIsland.night', 'skyIsland', { time: 'night' }, [['pip', 'c', 'sit', 'sleepy']]);
  run('skyIsland.highangle', 'skyIsland', { time: 'evening' }, [['pip', 'c', 'cheer', 'starry']], t => CAM.base({ tilt: -.8, z: 1.25, y: FLOOR - 260 * U }));

  // ---- crowd speed: 300 avatars ----
  TEST('sets_world.crowd300', (ctx, t) => {
    const cam = CAM.base();
    SETS.voidServer(ctx, cam, t, { lonely: true, fg: false });
    const moods = ['idle', 'cheer', 'jump', 'panic', 'run'], mood = moods[Math.round(t * 2) % 5];
    ctx.getImageData(0, 0, 1, 1);
    const t0 = performance.now();
    CROWD.draw(ctx, cam, t, { x0: -W * .1, x1: W * 1.1, y0: FLOOR - 520 * U, y1: FLOOR + 120 * U, n: 300, seed: 3, mood, nameplates: .15, scale: .42 });
    ctx.getImageData(0, 0, 1, 1);   // flush the canvas so the timing includes rasterising
    const dt = performance.now() - t0;
    console.log(`crowd300 ${FORMAT} ${mood}: ${dt.toFixed(2)} ms`);
    SCREEN(ctx); text(ctx, `CROWD 300 · ${mood} · ${dt.toFixed(1)} ms`, CX, 90 * U, 54 * U, '#FFFFFF', INK, 10 * U, TITLE, 400);
  }, { times: [0, .5, 1, 1.5, 2] });

  // ---- sky face: the parent's giant face above the small avatar (drawn through o.sky, behind everything) ----
  const skyFace = (id, face) => (c, cm, tt) => {
    applyCam(c, cm, .12);
    const s = FORMAT === 'long' ? H * .37 : W * .68, hy = FORMAT === 'long' ? H * .22 : H * .24;
    c.globalAlpha = .9;
    CP.draw(c, { id, x: CX, y: hy + CP.headOffset(id, s), s, pose: 'idle', face, t: tt });
    c.globalAlpha = 1;
  };
  TEST('sets_world.skyface.obby', (ctx, t) => {
    const cam = CAM.style(CAM.base({ tilt: .3 }), t, { push: .03 });
    const R = SETS.obby(ctx, cam, t, { time: 'evening', sky: skyFace('mom', 'angry') });
    applyCam(ctx, cam, 1);
    CP.draw(ctx, { id: 'pip', x: R.spots.c[0], y: R.spots.c[1], s: S * .8, pose: 'shrug', face: 'worried', t });
    R.fg(ctx);
  }, { times: [0, 1] });
  TEST('sets_world.skyface.park', (ctx, t) => {
    const cam = CAM.base({ tilt: .3 });
    const R = SETS.patchPark(ctx, cam, t, { time: 'night', spawn: .8, skyline: false, sky: skyFace('dad', 'smug') });
    applyCam(ctx, cam, 1);
    CP.draw(ctx, { id: 'pip', x: R.spots.c[0], y: R.spots.c[1], s: S * .8, pose: 'think', face: 'shock', t });
    R.fg(ctx);
  }, { times: [0] });

  // ---- world kit pieces in plain 2D ----
  TEST('sets_world.kit', (ctx, t) => {
    ctx.fillStyle = '#BFE6FF'; ctx.fillRect(0, 0, W, H);
    const y = H * .62, n = FORMAT === 'long' ? 5 : 3, sp = W / (n + 1);
    const kinds = ['tower', 'shop', 'portal', 'house', 'block'];
    for (let i = 0; i < n; i++) WORLDKIT.building(ctx, sp * (i + 1), y, sp * .7, 300 * U + i * 60 * U, i + 1, { kind: kinds[i % 5], sign: ['SHOP', 'OBBY', 'CAFE'][i % 3], t, vp: [CX, H * .2] });
    for (let i = 0; i < 4; i++) WORLDKIT.blockTree(ctx, W * (.15 + i * .23), H * .8, 160 * U, i, { kind: ['block', 'ball', 'palm', 'pine'][i], t, vp: [CX, H * .5] });
    for (let i = 0; i < 3; i++) WORLDKIT.cloud(ctx, W * (.2 + i * .3), H * .15, 110 * U, i + 3, {});
    WORLDKIT.block(ctx, W * .05, H * .9, 200 * U, 120 * U, 160 * U, '#FF5E7E', { studs: 4, vp: [CX, H * .6] });
    WORLDKIT.pad(ctx, CX, H * .95, 300 * U, t, { vp: [CX, H * .6], glow: 1 });
    for (let i = 0; i < 12; i++) CROWD.avatar(ctx, W * (.06 + i * .08), H * .3, 40 * U, i + 5, { mood: ['idle', 'cheer', 'panic'][i % 3], t, nameplate: true });
  }, { times: [0] });
})();
