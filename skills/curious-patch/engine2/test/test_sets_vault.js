// Tests for sets_vault.js (V13 SETS.eggVault) and the V13 egg / power kit it shows off: PROP.egg states,
// PROP.starNote, FX.shield / beam / cracks / motes, UI.rarityTag / alarm. Run (from engine2/):
//   NODE_PATH=../../../kit/node_modules node tools/test.js sets_vault. --format short --mods sets_home,props,fx,ui
//   (and --format long). @0 / @1 = the two times listed per test.
(function () {
  const cast = (ctx, cam, R, list, t) => { applyCam(ctx, cam, 1); for (const [id, spot, pose, face, flip] of list) { const p = R.spots[spot]; if (p) CP.draw(ctx, { id, x: p[0], y: p[1], s: S0, pose, face, t, flip }); } };
  const run = (name, o, list, camFn, times = [0, 1]) => TEST('sets_vault.' + name, (ctx, t) => {
    const cam = camFn ? camFn(t) : CAM.base();
    const R = SETS.eggVault(ctx, cam, t, typeof o === 'function' ? o(t) : o);
    cast(ctx, cam, R, list || [], t); R.fg(ctx);
  }, { times });
  run('default', {}, [['pip', 'center', 'hips', 'smug']]);
  run('alarm.cracking', t => ({ alarm: t, eggs: ['#4CC77A', '#A864F0', '#FFB627', '#FF4F8B'].map((col, i) => ({ col, label: ['DAD', 'MOM', 'LEO', 'PARK'][i], crack: .3 + t * .7, red: t, beep: t > .5 ? 1 : 0 })) }), [['pip', 'center', 'scared', 'panic']]);
  run('door.open.closeup', t => ({ door: t }), [], t => CAM.base({ x: CX, y: FLOOR - 600 * U, z: 1.4 }));
  // the egg prop: every state side by side (screen space, no set)
  TEST('sets_vault.eggs', (ctx, t) => {
    ctx.fillStyle = '#2B2350'; ctx.fillRect(0, 0, W, H);
    const states = [{ col: '#EFE6D2', rarity: 'COMMON', plain: true, tape: true, dent: true }, { col: '#3FCB72', rarity: 'RARE', glow: .6 }, { col: '#A864F0', rarity: 'EPIC', crack: t },
      { col: '#FFB627', rarity: 'LEGENDARY', glow: .8 }, { col: '#FF4F8B', rarity: 'MYTHIC', crack: 1, red: t, beep: 1 }, { col: '#EFE6D2', plain: true, tape: true, open: t, inside: (c, w) => PROP.starNote({ t })(c, w * .9) }];
    states.forEach((s, i) => { const x = W * (.2 + (i % 3) * .3), y = H * (i < 3 ? .42 : .8); ctx.save(); ctx.translate(x, y); PROP.egg(Object.assign({ t }, s))(ctx, 170 * U); ctx.restore(); });
    UI.rarityTag(ctx, .2 + t, { rarity: 'MYTHIC', x: CX, y: H * .1, sub: 'RARITY TAG' });
  });
  TEST('sets_vault.powerfx', (ctx, t) => {
    ctx.fillStyle = '#7FB8E8'; ctx.fillRect(0, 0, W, H);
    CP.draw(ctx, { id: 'pip', x: W * .3, y: H * .8, s: S0, pose: 'idle', face: 'grin', t });
    FX.shield(ctx, 1 + t, { t0: 0, x: W * .3, y: H * .8 - 230 * U, r: 290 * U, col: '#4CEB7A', hits: [1 + t - .1], hitAt: [1, -.2] });
    FX.beam(ctx, 1 + t, { t0: 0, x0: W * .55, y0: H * .3, x1: W * .95, y1: H * .45, col: '#C58BFF' });
    FX.cracks(ctx, t, { t0: 0, x: W * .75, y: H * .62, r: 220 * U, k: .3 + t * .7 });
    FX.motes(ctx, t * 3, { kind: 'sparkle', col: '#FFF4C2' });
    UI.alarm(ctx, .4 + t, { text: 'ALARM TEST' });
  });
})();
