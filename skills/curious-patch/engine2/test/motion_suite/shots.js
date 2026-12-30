// =====================================================================================
//  Engine 2 motion acceptance suite (v10.1): T1-T10, one source for both formats.
//  Built by engine2/tools/suite.sh <out-dir> short|long [diag]. No voice, no captions: every test must read
//  from the picture alone. FORMAT picks the directing profile (short: tighter sizes, long: wider, more room,
//  a little more breathing time around each action). The physics and contact times are the same in both.
//  window.SUITE lists each test's shot spans (used by tools/trace.js, the QA and the reel cutter).
// =====================================================================================
const LONG = FORMAT === 'long';
const A = (id, o) => ACT.make(id, o);
const G = id => CP.metrics(id, S0);
const LW = id => G(id).tW / 2;                  // leg (= foot) width
const BR = SPOTS('bedroom'), KT = SPOTS('kitchen'), HW = SPOTS('hallway'), LR = SPOTS('livingRoom'), LV = SPOTS('lava', { level: .7 });
const SZ = (s, l) => LONG ? l : s;
const PAD = LONG ? .3 : 0;                      // long form: extra hold after the action
// FIT(x0, x1, floorY, top): a locked frame of the action: the world span x0..x1 fills the width, the floor line
// sits at o.floor of the frame height (short .8, long .86) and `top` px above the floor stay in frame
const FIT = (x0, x1, fy, top = 500 * U, o = {}) => {
  const fl = o.floor ?? (LONG ? .86 : .8), z = Math.min(W / (x1 - x0), (H * fl - H * .05) / top);
  return CAM.base({ x: (x0 + x1) / 2 + (o.dx || 0), y: fy - (fl - .5) * H / z, z });
};
const SHOTS = [], SUITE = [];
let T = 0;
function TAG(ctx, id, name) {
  SCREEN(ctx); ctx.save(); const k = U * (LONG ? .72 : 1);
  ctx.font = `600 ${Math.round(30 * k)}px Fredoka`; const txt = id + '  ' + name, w = ctx.measureText(txt).width + 30 * k;
  ctx.globalAlpha = .8; ctx.fillStyle = '#1E1B2E'; rrect(ctx, 24 * k, 24 * k, w, 52 * k, 16 * k); ctx.fill();
  ctx.globalAlpha = 1; ctx.fillStyle = '#FFFFFF'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 39 * k, 51 * k); ctx.restore();
}
// add(id, name, sub, dur, fn(lt, t0) -> scene object): one shot of a test (a test may have several shots)
function add(id, name, sub, dur, fn) {
  const a = T; T += dur;
  const label = sub ? name + ' / ' + sub : name;
  SHOTS.push(shot(a, T, scene(lt => Object.assign({ calm: 0, style: { push: 0, float: false } }, fn(lt, a), { ui: ctx => TAG(ctx, id, label) })), { tr: 'cut' }));
  let e = SUITE.find(s => s.id === id); if (!e) { e = { id, name, shots: [] }; SUITE.push(e); }
  e.shots.push({ sub: sub || '', t0: a, t1: T });
}

// ---------- T1 sock pickup + throw into the basket ----------
{ const L = LW('pip'), y = BR.center[1], x = BR.center[0] + SZ(40, 0) * U, sw = 100 * U, sock = [x + SZ(250, 290) * U, y - .52 * sw], bx = x - SZ(300, 420) * U;
  add('T1', 'SOCK PICKUP + THROW', '', 3.7 + PAD, lt => ({ set: 'bedroom',
    actors: [A('pip', { x, y, face: 'curious', faces: [[1.0, 'determined'], [2.48, 'grin', 'react']], looks: [[0, [sock[0] - 60 * U, y - 30 * U]]],
      do: [[0, 'idle'], [.35, 'pickup', { at: .5, thenLook: [.95, [bx, y - 170 * U]] }], [1.55, 'toss', { at: .36, after: 'cam' }], [2.75, 'cheer']] })],
    props: [{ id: 'sock', draw: PROP.sock({ mirror: true }), w: sw, at: sock, rot: -Math.PI / 2, grip: [.2 * sw, -1.11 * sw], heldRot: 0, noShadow: true, grab: { by: 'pip', hand: 'R' }, release: { into: 'basket', h: 230 * U, dur: .52, rot: .25, spin: 2.2 } },
            { id: 'basket', draw: PROP.basket(), w: 260 * U, at: [bx, y + 6 * U], container: { open: .8, fill: .9 } }],
    cam: FIT(bx - 150 * U, sock[0] + SZ(80, 200) * U, y),
  }));
}
// ---------- T2 Mom finds the sock: one contact time for the hand and the sock ----------
{ const m = G('mom'), y = BR.center[1], x = BR.center[0] - SZ(60, 120) * U, sw = 100 * U, sx = x + SZ(265, 290) * U;
  add('T2', 'MOM FINDS THE SOCK', '', 3.5 + PAD, lt => ({ set: 'bedroom',
    actors: [A('mom', { x, y, face: 'blank', faces: [[1.15, 'suspicious', 'react'], [2.45, 'disappointed', 'react']], looks: [[0, [sx - 110 * U, y - 25 * U]]],
      do: [[0, 'stare', {}], [.6, 'pickup', { at: .55, lift: [x + 200 * U, y - m.legH - m.tH * .8], thenLook: [1.6, 'cam'] }]] })],
    props: [{ id: 'sock', draw: PROP.sock({ col: '#F4F1E8', stripe: '#7FB8FF', mirror: true }), w: sw, at: [sx, y - .52 * sw], rot: -Math.PI / 2, grip: [.2 * sw, -1.11 * sw], heldRot: 0, noShadow: true, grab: { by: 'mom', hand: 'R' } }],
    cam: FIT(x - SZ(260, 520) * U, sx + SZ(160, 420) * U, y, 560 * U),
  }));
}
// ---------- T3 bed launch: mattress squash, push-off, ceiling contact (2 frames), rebound, fall, landing ----------
{ const g = G('pip'), x = BR.bed[0], y = BR.bed[1], CEIL = -60 * U, Hc = y - CEIL - g.totalH;
  const pre = .32, D = 34 * U, by = FLOOR - 20 * U;
  const jp = { h: Hc + 260 * U, dur: 1.25, pre, ceil: Hc, hold: 2, rebound: .3, settle: .5, seeFace: 'shock', hitFace: 'dizzy' };
  const t0 = .25;                                                    // the jump starts here (shot time)
  const J = () => PHYS.jumpPlan(jp, { id: 'pip', x, y, s: S0 });
  // the mattress push (px, down) as a function of jump-clip time: the jumper's feet and the bed use the SAME numbers
  const surf = l => { const P = J(); if (l < 0) return 0; if (l < P.pre) return D * smooth(l / P.pre); const ta = l - P.pre; if (ta < P.tAir) return D * Math.exp(-ta * 14) * Math.cos(ta * 22); const u = ta - P.tAir; return 1.6 * D * Math.exp(-u * 5) * Math.sin(u * 14); };
  jp.surf = surf;
  add('T3', 'BED LAUNCH + CEILING', '', 2.9 + PAD, lt => ({ set: 'bedroom', setO: { bedSquash: surf(lt - t0) / ((by - y) * .22) },
    actors: [A('pip', { x, y, face: 'determined', faces: [[2.35, 'embarrassed', 'react']], do: [[0, 'idle'], [t0, 'jump', jp]] })],
    cam: CAM.rect(x - SZ(560, 1100) * U, CEIL - SZ(90, 60) * U, x + SZ(560, 1100) * U, FLOOR + SZ(60, 10) * U),
    world: (c, l) => { const P = J(), tl = t0 + P.pre + P.tAir; if (l >= tl) FX.symbol(c, l, { kind: 'dizzy', t0: tl + .05, ...FX.headOf('pip', x, y, S0), dur: 1.4 }); },
  }));
}
// ---------- T4 obby: run, jump up to a slab, land with the outer foot on the edge, teeter, recover, look back ----------
{ const L = LW('pip'), y0 = LV.l[1], hi = LV.high2, edge = hi[0] - 140 * U, at = [edge + 8 * U, hi[1]], out = -1;
  const takeoff = hi[0] - 330 * U, land = [at[0] - out * L / 2, hi[1]], tJ = .62;
  const jp = { to: land, h: (y0 - hi[1]) + 110 * U, dur: .7, pre: .1, settle: .12 }, tT = tJ + ACT.CLIPS.jump.dur(jp, { id: 'pip', x: takeoff, y: y0, s: S0 });
  add('T4', 'OBBY EDGE LANDING', '', 3.6 + PAD, lt => ({ set: 'lava', setO: { level: .7 },
    actors: [A('pip', { x: takeoff - 380 * U, y: y0, face: 'determined', looks: [[0, [hi[0], hi[1] - 120 * U]]],
      do: [[0, 'run', { to: takeoff, dur: tJ }], [tJ, 'jump', jp], [tT, 'teeter', { at, out, dur: 1.65, lookBack: [takeoff - 100 * U, y0 - 200 * U] }], [tT + 1.65, 'idle']] })],
    cam: FIT(takeoff - 470 * U, hi[0] + 200 * U, y0, (y0 - hi[1]) + 620 * U),
  }));
}
// ---------- T5 one-foot hop across cushions on the gold-sock foot (the floor is lava) ----------
{ const L = LW('pip'), y = BR.center[1], n = 4, sp = SZ(228, 290) * U, x0 = BR.center[0] - SZ(80, 200) * U - sp * 1.5, pw = 190 * U, PH = .5, h0 = pw * PH;
  const cols = ['#FFF6E0', '#FFB3CF', '#BDE7FF', '#FFE59A'], pats = ['dots', 'stripe', 'dots', 'stripe'];
  const pads = [...Array(n)].map((_, i) => [x0 + i * sp, y]);
  const land = [0, 22, -26, 10].map(v => v * U);                     // where the foot lands on each cushion (off centre -> tilt)
  const foot = 'l', off = -L / 2, hop0 = .55;                         // the hopping foot starts on cushion 0's centre
  const path = pads.slice(1).map((p, i) => [p[0] + land[i + 1], p[1] - h0]);
  const hp = { path, foot, hop: .5, h: 120 * U, contact: .42 };
  const st0 = { id: 'pip', x: pads[0][0] + land[0] - off, y: y - h0 + 26 * U, s: S0 };
  const H = PHYS.hopPlan(hp, st0), DEP = 26 * U;
  // cushion 0 is already loaded (he stands on it): full depth until the first take-off, then it springs back
  const sink = (i, l) => i === 0 && l < H.contacts[0][1] ? DEP : PHYS.hopSink(H, i, l, DEP);
  hp.surf = (i, l) => sink(i, l) - (i === 0 ? DEP : 0);
  // the camera travels with him (a pure moving average of his root over +-0.24 s), close enough to read the gold foot;
  // the cushions he is on and the next one stay in frame
  const pipSpec = A('pip', Object.assign({}, st0, { face: 'nervous', faces: [[1.0, 'determined'], [2.35, 'relieved', 'react']], over: { shoeL: '#FFC93C', soleGlow: '#FFE89A' },
    looks: [[0, [pads[3][0], y - 80 * U]]], do: [[0, 'idle'], [hop0, 'hop', hp]] }));
  const camX = l => { let s = 0; for (let k = -4; k <= 4; k++) s += ACT.eval(pipSpec, Math.max(0, l + k * .06)).opts.x; return s / 9 + SZ(60, 120) * U; };
  const Z5 = SZ(1.32, 1.3);
  if (typeof window !== 'undefined') window.__T5 = { camX, pipSpec };
  add('T5', 'ONE-FOOT CUSHION HOP', '', 3.3 + PAD, lt => {
    const l = lt - hop0;
    const props = pads.map((p, i) => {
      const d = l >= 0 ? sink(i, l) : (i === 0 ? DEP : 0), press = clamp(d / (h0 * .38)), fx = i === 0 ? land[0] : land[i];
      return { id: 'cushion' + i, draw: PROP.pillow({ col: cols[i], pattern: pats[i], press, dent: fx / (pw * .5), h: PH }), w: pw, at: [p[0], p[1]], rot: fx / (pw * .5) * .07 * press, noShadow: false };
    });
    return { set: 'bedroom',
      actors: [pipSpec],
      props, cam: CAM.base({ x: camX(lt), y: y - (SZ(.8, .86) - .5) * (2 * CY) / Z5, z: Z5 }),     // (H is the hop plan in this block)
    };
  });
}
// ---------- T6 suspicious scan, then a double take at a VISIBLE golden sock (an obby collectible at head height) ----------
{ const y = BR.center[1], x = BR.center[0] - SZ(90, 200) * U, g = G('pip'), gx = x + SZ(290, 420) * U, gw = 96 * U, gy = y + g.hY + g.hh * .9;
  add('T6', 'SCAN + DOUBLE TAKE', '', 3.4 + PAD, lt => ({ set: 'bedroom',
    actors: [A('pip', { x, y, face: 'suspicious', do: [[0, 'lookAround', { marks: [[0, -1], [.36, 1], [.74, -1]], dur: 1.1 }], [1.1, 'doubleTake', { target: [gx, gy - 40 * U], at: .5, face: 'greedy', dur: 1.0 }], [2.3, 'point', { dir: 1 }]] })],
    props: [{ id: 'gold', draw: PROP.goldSock(), w: gw, at: [gx, gy + Math.sin(lt * 3.2) * 7 * U], rot: Math.sin(lt * 2.1) * .12, glow: '#FFE89A', noShadow: true }],
    cam: CAM.base({ x: (x + gx) / 2 + SZ(0, 40) * U, y: y + g.hY + g.hh * .7, z: SZ(1.75, 1.45) }),
    world: (c, l) => { FX.symbol(c, l, { kind: 'sparkles', t0: .3, x: gx - 30 * U, y: gy - 120 * U, s: 90 * U, dur: 3 }); if (l > 1.6) FX.symbol(c, l, { kind: 'exclaim', t0: 1.6, ...FX.headOf('pip', x, y, S0), side: 1 }); },
  }));
}
// ---------- T7 walking diagnostics ----------
{ const y = HW.center[1], xl = HW.center[0] - SZ(380, 700) * U, xr = HW.center[0] + SZ(380, 700) * U;
  add('T7', 'WALK', 'STATIC CAM L>R', 2.7 + PAD, lt => ({ set: 'hallway',
    actors: [A('pip', { x: xl, y, face: 'happy', do: [[0, 'idle'], [.2, 'walk', { to: xr, dur: 2.2 }]] })],
    cam: FIT(xl - 120 * U, xr + 120 * U, y),
  }));
  add('T7', 'WALK', 'TRACKING CAM R>L', 2.7 + PAD, lt => ({ set: 'hallway',
    actors: [A('pip', { x: xr, y, face: 'curious', flip: true, do: [[0, 'idle'], [.2, 'walk', { to: xl, dur: 2.2 }]] })],
    cam: { on: 'pip', size: SZ('MWS', 'WS') },
  }));
  add('T7', 'WALK', 'ADULT (MOM) L>R', 2.9 + PAD, lt => ({ set: 'hallway',
    actors: [A('mom', { x: xl, y, face: 'determined', do: [[0, 'idle'], [.2, 'walk', { to: xr, dur: 2.4 }]] })],
    cam: FIT(xl - 120 * U, xr + 120 * U, y, 540 * U),
  }));
  add('T7', 'WALK', 'RUN TO STOP', 2.3 + PAD, lt => ({ set: 'hallway',
    actors: [A('pip', { x: xl, y, face: 'determined', faces: [[1.45, 'relieved', 'react']], do: [[0, 'idle'], [.2, 'run', { to: xr, dur: 1.25 }], [1.45, 'idle']] })],
    cam: FIT(xl - 120 * U, xr + 120 * U, y),
  }));
}
// ---------- T8 "I can explain" (palms, step back), the side-of-the-head scratch, then a slip on a visible comic ----------
{ const L = LW('pip'), y = BR.center[1], x = BR.center[0] - SZ(60, 120) * U, cw = 175 * U;
  const spec = { id: 'pip', x, y, s: S0, do: [[0, 'explain', { dir: 1 }], [1.05, 'scratch', { hand: 'R' }], [2.05, 'slip', {}]] };
  const st = ACT.stateAt(Object.assign({ seed: 0 }, spec), 2.06).st;
  const on = [st.x + L / 2 + L * .78, y], sp = { on, foot: 'r', dir: 1, onH: 16 * U, dist: L * .82, endFace: 'nervous', after: 'cam' };
  spec.do[2][2] = sp;
  add('T8', 'EXPLAIN / SCRATCH / SLIP', '', 3.6 + PAD, (lt, a) => {
    const o = lt >= 2.05 ? PHYS.slipObject(sp, st, lt - 2.05) : { x: on[0], y, rot: 0 };
    return { set: 'bedroom',
      actors: [A('pip', Object.assign({}, spec, { face: 'nervous', faces: [[1.05, 'guilty']], speaks: [[a + .1, a + .9]], looks: [[0, 'cam'], [1.1, [x - 320 * U, y - 420 * U]]] }))],
      props: [{ id: 'comic', draw: PROP.comic(), w: cw, at: [o.x, y], rot: lt > 2.3 ? Math.sin((lt - 2.3) * 6) * .05 * Math.exp(-(lt - 2.3) * 3) : 0, noShadow: false }],
      cam: FIT(x - SZ(250, 560) * U, on[0] + SZ(300, 520) * U, y),
    };
  });
}
// ---------- T9 Dad lifts the full laundry basket with both hands: weight, strain, the step back ----------
{ const g = G('dad'), y = KT.center[1], x = KT.center[0] - SZ(0, 80) * U, bw = 300 * U;
  add('T9', 'DAD TWO-HAND LIFT', '', 3.6 + PAD, lt => ({ set: 'kitchen',
    actors: [A('dad', { x, y, face: 'determined', do: [[0, 'idle'], [.35, 'lift', { at: .6, heavy: 1, hold: [x, y - g.legH - g.tH * .38], strainFace: 'yell', endFace: 'overconfident', after: 'cam' }]] })],
    props: [{ id: 'basket', draw: PROP.basket({ full: true, fill: .95, col: '#E8913C' }), w: bw, at: [x, y + 14 * U], front: true, container: { open: .8, fill: .95 },
      grips: [[-.33 * bw, -.515 * bw], [.33 * bw, -.515 * bw]], grab: { by: 'dad', clip: 'lift', hand: 'both' } }],
    cam: FIT(x - SZ(300, 620) * U, x + SZ(300, 620) * U, y, 590 * U),
  }));
}
// ---------- T10 Mina gives the command: the yell face lands WITH the first word (no reaction lag on speech) ----------
{ const y = BR.center[1], x = BR.center[0] - SZ(0, 80) * U;
  add('T10', 'MINA COMMAND', '', 3.1 + PAD, (lt, a) => ({ set: 'bedroom',
    actors: [A('mina', { x, y, face: 'blank', faces: [[.45, 'mischief', 'react'], [1.2, 'yell'], [2.25, 'smug']], speaks: [[a + 1.2, a + 2.05]],
      looks: [[0, [x - 320 * U, y - 300 * U]], [.4, 'cam']], do: [[0, 'stare', { dir: 1 }], [1.2, 'point', { dir: 1 }], [2.25, 'cross']] })],
    cam: { on: 'mina', size: SZ('MCU', 'MS'), lock: 0 },
  }));
}
if (typeof window !== 'undefined') window.SUITE = SUITE;
const CUES = [];
const MUSIC = [[0, 'happy']];
