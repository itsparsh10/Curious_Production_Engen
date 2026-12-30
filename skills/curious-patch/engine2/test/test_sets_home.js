// Tests for sets_home.js (HOME + NEIGHBOURHOOD + SCHOOL sets).
// Run from engine2: NODE_PATH=../../../kit/node_modules node tools/test.js sets_home. --format short|long
(function () {
  // subject anchor for CAM.frame (motion.js is not loaded in module tests)
  const sub = (id, x, y, s = S0) => ({ x, y, headX: x, headY: y - CP.headOffset(id, s), headW: s * CP.scaleOf(id), height: CP.totalHeight(id, s) });
  const put = (ctx, cam, cast, t) => {
    applyCam(ctx, cam, 1);
    for (const c of cast) {
      if (c.dog) { CP.drawDog(ctx, { x: c.at[0], y: c.at[1], s: S0 * .8, t, face: 'happy' }); continue; }
      SETKIT.shadow(ctx, c.at[0], c.at[1] + 2 * U, S0 * .55, S0 * .12, .2);
      CP.draw(ctx, { id: c.id, x: c.at[0], y: c.at[1], s: S0, pose: c.pose || 'idle', face: c.face || 'happy', t });
    }
  };
  const timeLabel = performance && performance.now ? () => performance.now() : () => 0;
  // one test frame: set + cast + over + fg; prints render time
  const frame = (name, o0, castFn, camFn, overs) => (ctx, t) => {
    let o = o0;
    if (typeof o === 'function') o = o(t);
    const sp0 = SETS[name](document.createElement('canvas').getContext('2d'), CAM.base(), 0, o).spots;   // spots for the camera
    const cast = castFn(sp0);
    const cam = camFn ? camFn(sp0, cast) : CAM.base();
    const t0 = timeLabel();
    const S = SETS[name](ctx, cam, t, o);
    // characters behind a prop (seated at a table, tucked in bed) first, then the prop again, then the rest
    const behind = c => overs && overs.length && c.pose === 'sit';
    put(ctx, cam, cast.filter(behind), t);
    for (const n of overs || []) S.over(ctx, n);
    put(ctx, cam, cast.filter(c => !behind(c)), t);
    S.fg(ctx);
    const ms = timeLabel() - t0;
    console.log(`time ${name} ${FORMAT} ${ms.toFixed(1)}ms`);
    SCREEN(ctx); text(ctx, `${name} ${Math.round(ms)}ms`, 20 * U, 30 * U, 22 * U, '#fff', INK, 5 * U, UIF, 700, 'left');
  };
  const close = (id, at) => () => Object.assign(CAM.frame(sub(id, at[0], at[1]), 'MCU'), { dof: 26 });
  const wide = () => Object.assign(CAM.base(), { z: .72 });

  const LR = 'livingRoom';
  const lrCast = s => [{ id: 'dad', at: s.sofaL, pose: 'sit' }, { id: 'pip', at: s.center, face: 'grin', pose: 'wave' }, { id: 'mina', at: s.right, face: 'laugh' }];
  TEST('sets_home.livingRoom.afternoon', frame(LR, { time: 'afternoon' }, lrCast), { times: [0] });
  TEST('sets_home.livingRoom.night', frame(LR, { time: 'night', tv: 'on' }, lrCast), { times: [0] });
  TEST('sets_home.livingRoom.props', frame(LR, { time: 'evening', door: .8, tv: 'on', curtains: .3, mess: .8 }, lrCast, wide), { times: [1] });
  TEST('sets_home.livingRoom.blockify', frame(LR, { time: 'afternoon', blockify: .5 }, lrCast), { times: [0] });
  TEST('sets_home.livingRoom.damage', frame(LR, { time: 'morning', damage: .85 }, lrCast), { times: [0] });
  TEST('sets_home.livingRoom.close', frame(LR, { time: 'afternoon' }, lrCast, (s) => close('pip', s.center)()), { times: [0] });

  // the transformation as a sweep: blockify k = t / 2 (t .4 -> .2, 1 -> .5, 1.6 -> .8)
  TEST('sets_home.livingRoom.sweep', frame(LR, t => ({ time: 'afternoon', blockify: t / 2 }), lrCast), { times: [.4, 1, 1.6] });
  TEST('sets_home.classroom.sweep', frame('classroom', t => ({ time: 'morning', blockify: t / 2, blockOrigin: [CX - 160 * U, FLOOR - 600 * U] }), s => [{ id: 'bloom', at: s.board, face: 'shock', pose: 'shrug' }, { id: 'pip', at: s.center, face: 'starry', pose: 'cheer' }]), { times: [.4, 1, 1.6] });
  // the street is long enough to pan: both ends, zoomed out
  for (const [nm, px] of [['L', -.6], ['R', 1.6]]) TEST('sets_home.street.pan' + nm, frame('street', { time: 'afternoon', traffic: true }, s => [{ id: 'pip', at: [CX + (px - .5) * W * .8, FLOOR], pose: 'run', face: 'grin' }], () => CAM.base({ x: W * px, z: .7 })), { times: [0] });
  const KI = 'kitchen';
  const kiCast = s => [{ id: 'mom', at: s.center, face: 'happy', pose: 'hips' }, { id: 'mina', at: s.seatR, face: 'grin', pose: 'sit' }, { id: 'pip', at: s.right, face: 'shock' }];
  const kiOver = ['table'];
  TEST('sets_home.kitchen.afternoon', frame(KI, { time: 'afternoon' }, kiCast, null, kiOver), { times: [0] });
  TEST('sets_home.kitchen.night', frame(KI, { time: 'night' }, kiCast, null, kiOver), { times: [0] });
  TEST('sets_home.kitchen.props', frame(KI, { time: 'morning', fridge: .85, stove: true, door: .6, mess: .7 }, kiCast, wide, kiOver), { times: [1] });
  TEST('sets_home.kitchen.blockify', frame(KI, { time: 'afternoon', blockify: .5 }, kiCast, null, kiOver), { times: [0] });
  TEST('sets_home.kitchen.close', frame(KI, { time: 'evening', fridge: .5 }, kiCast, s => close('mom', s.center)(), kiOver), { times: [0] });

  const BR = 'bedroom';
  const brCast = s => [{ id: 'pip', at: s.bed, face: 'sleepy', pose: 'sit' }, { id: 'mom', at: s.center, face: 'smile', pose: 'wave' }, { id: 'bean', at: s.left, face: 'laugh' }];
  TEST('sets_home.bedroom.afternoon', frame(BR, { time: 'afternoon' }, brCast, null, ['bed']), { times: [0] });
  TEST('sets_home.bedroom.night', frame(BR, { time: 'night', screen: 'on' }, brCast, null, ['bed']), { times: [0] });
  TEST('sets_home.bedroom.bunk', frame(BR, { time: 'evening', bunk: true, door: .7, mess: .9, curtains: .2 }, s => [{ id: 'pip', at: s.bedTop, pose: 'sit', face: 'grin' }, { id: 'mina', at: s.bedBottom, pose: 'sit', face: 'laugh' }, { id: 'dad', at: s.center, pose: 'wave', face: 'happy' }], wide, ['bunkTop', 'bunkBottom']), { times: [1] });
  TEST('sets_home.bedroom.blockify', frame(BR, { time: 'morning', blockify: .5 }, brCast, null, ['bed']), { times: [0] });
  TEST('sets_home.bedroom.damage', frame(BR, { time: 'night', damage: .9, damageT0: 0 }, brCast, null, ['bed']), { times: [1.2] });
  const BY = 'backyard';
  const byCast = s => [{ id: 'dad', at: s.left, face: 'happy', pose: 'point' }, { id: 'pip', at: s.center, face: 'grin', pose: 'cheer' }, { dog: true, at: s.doghouse }];
  TEST('sets_home.backyard.afternoon', frame(BY, { time: 'afternoon' }, byCast), { times: [0] });
  TEST('sets_home.backyard.night', frame(BY, { time: 'night' }, byCast), { times: [0] });
  TEST('sets_home.backyard.props', frame(BY, { time: 'evening', door: .8, mess: .8 }, byCast, s => Object.assign(CAM.base({ x: CX - 350 * U }), { z: .75 })), { times: [1] });
  TEST('sets_home.backyard.blockify', frame(BY, { time: 'morning', blockify: .5 }, byCast), { times: [0] });
  TEST('sets_home.backyard.close', frame(BY, { time: 'afternoon' }, byCast, s => close('pip', s.center)()), { times: [0] });

  const ST = 'street';
  const stCast = s => [{ id: 'leo', at: s.left, face: 'grin', pose: 'wave' }, { id: 'pip', at: s.center, face: 'happy' }, { id: 'mom', at: s.right, face: 'smile', pose: 'wave' }];
  TEST('sets_home.street.afternoon', frame(ST, { time: 'afternoon' }, stCast), { times: [0] });
  TEST('sets_home.street.night', frame(ST, { time: 'night' }, stCast), { times: [0] });
  TEST('sets_home.street.traffic', frame(ST, { time: 'morning', traffic: true, mess: .6 }, stCast, s => Object.assign(CAM.base({ x: CX + .9 * W }), { z: .72 })), { times: [1.5] });
  TEST('sets_home.street.blockify', frame(ST, { time: 'afternoon', blockify: .5 }, stCast), { times: [0] });
  TEST('sets_home.street.close', frame(ST, { time: 'evening' }, stCast, s => close('pip', s.center)()), { times: [0] });

  const SE = 'schoolExterior';
  const seCast = s => [{ id: 'pip', at: s.center, face: 'grin', pose: 'wave' }, { id: 'zoe', at: s.left, face: 'happy' }, { id: 'leo', at: s.right, face: 'laugh', pose: 'cheer' }];
  TEST('sets_home.schoolExterior.morning', frame(SE, { time: 'morning' }, seCast), { times: [0] });
  TEST('sets_home.schoolExterior.night', frame(SE, { time: 'night', gate: 0 }, seCast), { times: [0] });
  TEST('sets_home.schoolExterior.props', frame(SE, { time: 'evening', gate: .4, doors: 1, mess: .6 }, seCast, wide), { times: [1] });
  TEST('sets_home.schoolExterior.blockify', frame(SE, { time: 'afternoon', blockify: .5 }, seCast), { times: [0] });
  TEST('sets_home.schoolExterior.close', frame(SE, { time: 'afternoon' }, seCast, s => close('zoe', s.left)()), { times: [0] });

  const CL = 'classroom';
  const clCast = s => [{ id: 'bloom', at: s.board, face: 'smug', pose: 'point' }, { id: 'pip', at: s.center, face: 'shock' }, { id: 'leo', at: s.right, face: 'grin', pose: 'wave' }];
  TEST('sets_home.classroom.afternoon', frame(CL, { time: 'afternoon' }, clCast), { times: [0] });
  TEST('sets_home.classroom.night', frame(CL, { time: 'night', board: 'HOMEWORK:\nFinish 10 obbies' }, clCast), { times: [0] });
  TEST('sets_home.classroom.props', frame(CL, { time: 'morning', boardKind: 'smart', bunting: true, door: .7, mess: .8 }, s => [{ id: 'bloom', at: s.teacher, face: 'happy', pose: 'sit' }, { id: 'pip', at: s.desk, face: 'cry', pose: 'sit' }, { id: 'zoe', at: s.center, face: 'laugh', pose: 'cheer' }], wide, ['teacherDesk', 'desks']), { times: [1] });
  TEST('sets_home.classroom.blockify', frame(CL, { time: 'afternoon', blockify: .5 }, clCast), { times: [0] });
  TEST('sets_home.classroom.damage', frame(CL, { time: 'afternoon', damage: .8 }, clCast), { times: [0] });
  TEST('sets_home.classroom.close', frame(CL, { time: 'afternoon' }, s => [{ id: 'pip', at: s.desk, face: 'worried', pose: 'sit' }, { id: 'bloom', at: s.board, face: 'smug', pose: 'point' }], s => close('pip', s.desk)(), ['desks']), { times: [0] });

  const HW = 'hallway';
  const hwCast = s => [{ id: 'pip', at: s.center, face: 'grin', pose: 'run' }, { id: 'leo', at: s.left, face: 'happy', pose: 'wave' }, { id: 'zoe', at: s.right, face: 'laugh' }];
  TEST('sets_home.hallway.afternoon', frame(HW, { time: 'afternoon' }, hwCast), { times: [0] });
  TEST('sets_home.hallway.night', frame(HW, { time: 'night' }, hwCast), { times: [0] });
  TEST('sets_home.hallway.props', frame(HW, { time: 'morning', locker: { 6: .9, 8: .5 }, door: .8, mess: .7 }, s => [{ id: 'pip', at: s.locker, face: 'shock' }, { id: 'leo', at: s.right, face: 'grin' }, { id: 'mina', at: s.door, face: 'happy', pose: 'wave' }], wide), { times: [1] });
  TEST('sets_home.hallway.blockify', frame(HW, { time: 'afternoon', blockify: .5 }, hwCast), { times: [0] });
  TEST('sets_home.hallway.close', frame(HW, { time: 'afternoon' }, hwCast, s => close('pip', s.center)()), { times: [0] });

  TEST('sets_home.bedroom.close', frame(BR, { time: 'night' }, brCast, s => close('pip', s.bed)(), ['bed']), { times: [0] });
})();
