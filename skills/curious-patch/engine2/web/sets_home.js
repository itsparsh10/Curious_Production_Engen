// =====================================================================================
//  sets_home.js · HOME + NEIGHBOURHOOD + SCHOOL sets (built on SETKIT from sets_base.js)
//  SETS.<name>(ctx, cam, t, o) -> { floor, wall, spots, fg(ctx), over(ctx, name), bounds }
//  Shared options on every set:
//    time 'morning'|'afternoon'|'evening'|'night'   sky, sun/moon, window light, lamps lit at night
//    blockify 0..1 (+ blockOrigin [x, y])           transformation into the blocky toy world (wave)
//    damage 0..1 (+ damageT0)                       cracks spread, a picture tilts, chunks fall
//    mess 0..1                                      seeded clutter on the floor
//    lamp true|false                                force lamps on/off (default: on at evening/night)
//    seed                                           variation
//  Layers: outdoors p .1-.55 (inside windows), back wall p .85, floor + furniture p 1, fg p 1.2-1.6.
//  over(ctx, name) redraws a prop in front of a character placed behind it (desk, table, bed ...).
// =====================================================================================
var SETS = window.SETS = window.SETS || {};
var SETKIT = window.SETKIT = window.SETKIT || {};
(function () {
  'use strict';
  const K = SETKIT;
  const L1 = 4.5 * U, L2 = 3.2 * U, L3 = 2.2 * U;
  const PW = K.PW;
  const _h_WB = () => FLOOR - 240 * U;           // wall base line (far edge of the floor)
  const _h_CEIL = -60 * U;                       // top of the back wall
  const LONG = FORMAT === 'long';
  const _h_hours = o => o.clock ?? ({ morning: 7.25, afternoon: 15.5, evening: 18.75, night: 21 }[o.time || 'afternoon'] ?? 15.5);

  // generic interior: wall layer (blurred by depth), floor plane, furniture, clutter, damage, foreground.
  //   S: { wall, floor, back(c, R, V), floorFx(c, F, R), main(c, R, F), fg: [[p, fn(c, R)], ...], over: {name: fn(c, R)},
  //        spots, messKind, messAvoid, damageArea, origin }
  function _h_interior(ctx, cam, t, o, S) {
    const R = K.ctx(cam, t, o, S), WB = _h_WB(), CEIL = _h_CEIL;
    R.WB = WB; R.CEIL = CEIL;
    let pieces = [];
    K.at(ctx, cam, PW, c => {
      applyCam(c, cam, PW);
      const V = K.view(cam, PW, 80 * U);
      K.wall(c, R, V, Object.assign({ top: CEIL, base: WB }, S.wall));
      if (S.back) S.back(c, R, V);
      applyCam(c, cam, PW);
      const da = S.damageArea || { x0: CX - W * .9, x1: CX + W * .9, y0: Math.max(CEIL + 80 * U, WB - 900 * U), y1: WB - 120 * U };
      pieces = K.damageWall(c, R, da, { col: S.wall.col });
    });
    ctx.save();
    const F = K.plane(cam, { y0: WB, p0: PW, y1: FLOOR, p1: 1, k0: .8, k1: 1 });
    R.F = F;
    K.floor(ctx, F, R, S.floor || {});
    if (S.floorFx) S.floorFx(ctx, F, R);
    K.damageFloor(ctx, F, R, { col: (S.floor || {}).col });
    applyCam(ctx, cam, 1);
    if (S.main) S.main(ctx, R, F);
    K.mess(ctx, F, R, { kind: S.messKind || 'toys', avoid: S.messAvoid, v0: .35 });
    applyCam(ctx, cam, 1);
    K.damagePieces(ctx, R, pieces, WB + 110 * U);
    if (S.post) S.post(ctx, R, F);
    ctx.restore();
    const fgs = o.fg === false ? [] : (S.fg || []);          // o.fg: false -> no foreground pieces (planned occlusion)
    return {
      floor: FLOOR, wall: WB, ceil: CEIL, spots: S.spots, bounds: [CX - 1.1 * W, CX + 1.1 * W], R,
      fg: c => { for (const [p, fn] of fgs) K.at(c, cam, p, lc => { applyCam(lc, cam, p); fn(lc, R); }); },
      over: (c, name) => { const fn = S.over && S.over[name]; if (!fn) return; c.save(); applyCam(c, cam, 1); fn(c, R); c.restore(); },
    };
  }
  SETKIT._interior = _h_interior;
  // v10.2 house-to-obby: the floor of a room turns into lava (k 0..1). 0-.35: glowing cracks run along the boards out
  //   from `from` (world x); .35-.8: the boards sink into molten lava from the cracks; .8-1: the full lava floor with
  //   deep channels, hot seams and bubbles. Furniture is drawn after it, so the bed, desk and rug-free props stay islands.
  SETKIT.lavaFloor = (c, F, R, k, t, o = {}) => {
    const vm = F.vmax, u0 = -1.6 * W, u1 = 2.6 * W, from = o.from ?? CX, reach = 2.4 * W;
    const crack = smooth(clamp(k / .35)), melt = smooth(clamp((k - .3) / .5)), full = smooth(clamp((k - .75) / .25));
    const main = LOOK.c('lava.main', '#ED472B'), deep = LOOK.c('lava.deep', '#A92028'), hot = LOOK.c('lava.hot', '#FFD16B');
    SCREEN(c); c.save();
    // cracks: jagged hot lines that grow outward from the origin (the viewer sees WHERE the change starts)
    if (crack > 0 && full < 1) {
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (let i = 0; i < 34; i++) {
        const dir = hash1(i * 1.7 + 3) < .5 ? -1 : 1, len = reach * (.25 + .75 * hash1(i * 2.9)) * crack, v0 = vm * hash1(i * 5.3);
        c.beginPath(); let u = from, v = v0; let p = F(u, v); c.moveTo(p[0], p[1]);
        for (let s2 = 0; s2 < 9 && Math.abs(u - from) < len; s2++) { u += dir * len / 9; v = clamp(v + (hash1(i * 7 + s2) - .5) * vm * .25, 0, vm); p = F(u, v); c.lineTo(p[0], p[1]); }
        c.lineWidth = (3 + 5 * melt) * U * K.zoomAt(F.cam, 1); c.strokeStyle = rgba(hot, .9 * (1 - full)); c.stroke();
        c.lineWidth = (9 + 14 * melt) * U * K.zoomAt(F.cam, 1); c.strokeStyle = rgba(main, .35 * (1 - full)); c.stroke();
      }
    }
    // the molten floor: a wave from the origin outward
    if (melt > 0) {
      const ext = reach * melt * 1.15, a0 = Math.max(u0, from - ext), a1 = Math.min(u1, from + ext);
      c.beginPath(); K.quadF(c, F, a0, 0, a1, vm);
      const g0 = F(CX, 0), g1 = F(CX, vm), g = c.createLinearGradient(0, g0[1], 0, g1[1]);
      g.addColorStop(0, mixc(deep, main, .35)); g.addColorStop(.5, main); g.addColorStop(1, mixc(main, hot, .18));
      c.globalAlpha = clamp(.25 + .75 * melt); c.fillStyle = g; c.fill(); c.globalAlpha = 1;
      c.save(); c.clip();
      // World-anchored rafts of crust. Perspective flattens them at the rear of the room.
      if(full>0){
        c.save(); c.globalAlpha=full; c.lineJoin='round';
        for(let j=0;j<9;j++)for(let i=-10;i<20;i++){
          const seed=(i+13)*89+j*7, uu=CX+(i+.48*(j%2)+.1*Math.sin(t*.65+seed))*205*U;
          const vv=(j+.35+.25*hash1(seed))*vm/9;
          c.beginPath();
          for(let n=0;n<7;n++){
            const angle=n*Math.PI*2/7,rad=.75+.35*hash1(seed+n*.3);
            const q=F(uu+Math.cos(angle)*rad*97*U,vv+Math.sin(angle)*rad*vm*.055);
            if(n)c.lineTo(q[0],q[1]);else c.moveTo(q[0],q[1]);
          }
          c.closePath(); c.fillStyle=rgba(deep,.24+.30*hash1(seed)); c.fill();
          c.lineWidth=7*U*K.zoomAt(F.cam,1); c.strokeStyle=rgba('#FF632E',.82);c.stroke();
          c.lineWidth=2*U*K.zoomAt(F.cam,1);c.strokeStyle=rgba('#FFE27D',.35+.26*Math.sin(t*1.6+seed));c.stroke();
        }
        c.restore();
      }
      // deep channels and hot seams drift slowly (pure in t)
      for (let j = 0; j < 10; j++) {
        const v = vm * (j + .5) / 10, uOff = Math.sin(t * .4 + j * 1.3) * 60 * U;
        c.beginPath(); for (let u = a0; u <= a1; u += 120 * U) { const q = F(u + uOff, v + Math.sin(u * .004 + j) * vm * .03); u === a0 ? c.moveTo(q[0], q[1]) : c.lineTo(q[0], q[1]); }
        c.lineWidth = (j % 3 ? 10 : 4) * U * K.zoomAt(F.cam, 1); c.strokeStyle = j % 3 ? rgba(deep, .5) : rgba(hot, .55); c.stroke();
      }
      for (let i = 0; i < 42; i++) {
        const per = 1.4 + hash1(i * 3.3) * 1.4, ph = ((t + hash1(i * 4.1) * per) % per) / per, u = lerp(a0, a1, hash1(i * 6.7)), v = vm * (.1 + .85 * hash1(i * 8.9)), q = F(u, v), r = (8 + 12 * hash1(i)) * U * q[2] * full;
        if (r <= 0) continue;
        if (ph < .8) { const gg = smooth(ph / .8); c.beginPath(); c.arc(q[0], q[1], r * gg, Math.PI, 0); c.fillStyle = hot; c.fill(); c.lineWidth = 2 * U; c.strokeStyle = rgba('#8A1A10', .7); c.stroke(); }
      }
      c.restore();
      // the molten edge glows where it meets the boards that have not melted yet
      if (melt < 1) for (const ex of [a0, a1]) { const q0 = F(ex, 0), q1 = F(ex, vm); c.beginPath(); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); c.lineWidth = 14 * U; c.strokeStyle = rgba(hot, .6); c.stroke(); }
    }
    c.restore();
  };

  // helper: morph a prop with the blockify wave at its anchor
  const M = (c, R, x, y, size, fn) => K.morph(c, R.bp(x, y), x, y, fn, size);

  // ===================================================================================
  // livingRoom (Patchwork): sage quilted walls with stitched panels + scalloped trim, honey herringbone floor, arch window
  //   with coral gingham curtains, dusty-plum scalloped sofa (Patch star cushion), button floor lamp, spool side table,
  //   giant-button coffee table, scalloped rug, ribbon bunting, button wall clock, TV, family photos, plant, arched door, bookcase.
  //   o.tv 'off'|'on'|fn(ctx, x, y, w, h, t), o.door 0..1, o.curtains 0..1, o.lamp, o.view (window scenery)
  //   spots: sofa, sofaL, sofaR, center, left, right, door, tv, lamp, window
  SETS.livingRoom = (ctx, cam, t, o = {}) => {
    const WB = _h_WB(), sofaY = WB + 34 * U, sofaW = 640 * U;
    const winW = 560 * U, winB = WB - 300 * U, winT = Math.max(_h_CEIL + 150 * U, winB - (LONG ? 380 : 560) * U), winX = CX - winW / 2;
    const doorX = CX - 940 * U, tvX = CX + 930 * U, lampX = CX + 440 * U, sideX = CX - 440 * U;
    const win2X = CX + 1500 * U;
    let seats = [CX - 190 * U, CX, CX + 190 * U];
    const spots = {
      sofa: [CX, sofaY + 6 * U], sofaL: [CX - 190 * U, sofaY + 6 * U], sofaR: [CX + 190 * U, sofaY + 6 * U],
      center: [CX, FLOOR], left: [CX - 300 * U, FLOOR], right: [CX + 300 * U, FLOOR],
      door: [doorX, WB + 16 * U], tv: [tvX - 40 * U, FLOOR], lamp: [lampX, FLOOR], window: [CX, FLOOR],
    };
    const S = {
      spots, messKind: 'toys',
      wall: { col: '#65DBC4', pattern: 'quilt', pcol: rgba('#FFFBF2', .42), psize: 120 * U, wain: { h: 230 * U, col: '#159094', rail: '#FFFBF2' }, skirt: { h: 30 * U, col: '#FFFBF2' }, crown: { col: '#FFFBF2' }, scallop: '#FA9278', scallopDots: '#FFFBF2', ceil: '#44BDA9', blockCol: '#8ADB58', blockCol2: '#5CDBCC' },
      floor: { kind: 'herringbone', col: '#DB934B', col2: '#BD692D', blockCol: '#F0DA6C' },
      back: (c, R, V) => {
        const td = R.tod;
        // main window + curtains
        M(c, R, CX, winB, winW, b => K.window(c, cam, t, R, winX, winT, winW, winB - winT, { b, view: o.view || 'garden', panes: [3, 2], curtains: { col: '#FA9278', pattern: 'gingham', open: o.curtains ?? 1, tie: '#F7BE2E' }, seed: R.seed }));
        applyCam(c, cam, PW);
        // family photos around the window
        const fr = [[winX - 250 * U, winT + 40 * U, 200 * U, 150 * U, 'family', '#C19428'], [winX - 200 * U, winT + 240 * U, 130 * U, 160 * U, 'land', '#C84F44'],
          [winX + winW + 220 * U, winT + 30 * U, 170 * U, 200 * U, 'family', '#5390C5'], [winX + winW + 250 * U, winT + 280 * U, 140 * U, 110 * U, 'pet', '#9267AD']];
        if (!LONG) fr.push([CX, winT - 230 * U, 300 * U, 170 * U, 'family', '#C19428']);
        fr.forEach(([x, y, w, h, kind, col], i) => { if (!K.vis(V, x - w, x + w)) return; M(c, R, x, y + h / 2, w, b => K.frame(c, x, y, w, h, { kind, col, b, seed: i + R.seed, tilt: K.tiltOf(R, i) + (i === 3 ? .04 : 0) })); });
        // ribbon bunting across the top of the wall
        { const by = LONG ? winT - 70 * U : winT - 360 * U; M(c, R, CX, by, 900 * U, b => { K.bunting(c, CX - 1200 * U, by, CX - 120 * U, by - 20 * U, 70 * U, { b, n: 9 }); K.bunting(c, CX + 120 * U, by - 20 * U, CX + 1200 * U, by, 70 * U, { b, n: 9, cols: ['#5390C5', '#C19428', '#7EBB97', '#9267AD', '#C84F44'] }); }); }
        // button wall clock (was the thermostat)
        M(c, R, CX - 565 * U, WB - 335 * U, 60 * U, b => K.button(c, CX - 565 * U, WB - 335 * U, 42 * U, '#C19428', { b, thread: '#C84F44' }));
        // door
        if (K.vis(V, doorX - 200 * U, doorX + 200 * U)) M(c, R, doorX, WB, 300 * U, b => K.door(c, doorX, WB, 260 * U, 560 * U, { b, open: o.door || 0, col: '#FFFBF2', beyond: '#A28663', light: td.night >= .4 ? '#CF9C4B' : null, window: false, patch: '#C84F44' }));
        // bookcase + far window + frames for wide shots
        if (K.vis(V, CX - 1550 * U, CX - 1150 * U)) M(c, R, CX - 1350 * U, WB, 300 * U, b => K.bookcase(c, CX - 1500 * U, WB + 20 * U, 300 * U, 520 * U, 3, { b, col: '#B67A30' }));
        if (K.vis(V, win2X - 300 * U, win2X + 300 * U)) { M(c, R, win2X, winB, 400 * U, b => K.window(c, cam, t, R, win2X - 190 * U, winT + 40 * U, 380 * U, winB - winT - 40 * U, { b, view: o.view || 'garden', panes: [2, 2], curtains: { col: '#C84F44', pattern: 'gingham', open: o.curtains ?? 1, over: 50 * U }, seed: R.seed + 5, doghouse: false, treeX: .3 })); applyCam(c, cam, PW); }
        for (const [x, kind] of [[CX - 1950 * U, 'land'], [CX + 1950 * U, 'family'], [CX + 1150 * U, 'abstract']]) if (K.vis(V, x - 150 * U, x + 150 * U)) M(c, R, x, winT + 150 * U, 200 * U, b => K.frame(c, x, winT + 80 * U, 190 * U, 150 * U, { kind, b, seed: x }));
        // TV wall shelf
        if (K.vis(V, tvX - 300 * U, tvX + 300 * U)) M(c, R, tvX, WB - 560 * U, 300 * U, b => K.shelf(c, tvX - 200 * U, WB - 600 * U, 400 * U, 8, { b, items: ['plant', 'books', 'trophy'], t, col: '#B67A30' }));
      },
      floorFx: (c, F, R) => {
        K.windowLight(c, F, R, cam, winX + 20 * U, winW - 40 * U, winT + 20 * U, winB - 20 * U, { panes: 3 });
        K.rug(c, F, CX, .72, 430 * U, .42, { col: '#F5977A', col2: '#FFFBF2', inner: true, innerCol: '#FFF6E0', b: R.bp(CX, FLOOR - 60 * U) });
        if (R.tod.night >= .4) K.doorLight(c, F, doorX, 260 * U, o.door || 0, '#CF9C4B', .4);
      },
      main: (c, R) => {
        // side table + table lamp + plant
        // spool side table + table lamp
        M(c, R, sideX, sofaY, 160 * U, b => { const top = K.spool(c, sideX, sofaY, 150 * U, 145 * U, '#C18F49', '#4EA29A', { b }); K.lamp(c, sideX - 10 * U, top - 2 * U, { kind: 'table', lit: R.lit, b, h: 140 * U, base: '#C84F44', col: '#FFF6E0' }); });
        M(c, R, CX, sofaY, sofaW, b => { const r = K.sofa(c, CX, sofaY, sofaW, { b, col: '#F26B33' }); seats = r.seats; });
        M(c, R, lampX, sofaY, 200 * U, b => K.lamp(c, lampX, sofaY - 4 * U, { kind: 'floor', lit: R.lit, b, h: 470 * U, col: '#FFF6E0', base: '#4EA29A', trim: '#4EA29A', metal: '#B67A30' }));
        // TV on a low cabinet
        if (Math.abs(tvX - cam.x) < W * 2.2) M(c, R, tvX, sofaY, 420 * U, b => { K.cube(c, tvX - 210 * U, sofaY + 10 * U, 420 * U, 120 * U, 34 * U, '#B67A30', { b }); if (b <= .5) { K.stitchRect(c, tvX - 210 * U, sofaY - 110 * U, 420 * U, 120 * U, 4 * U, K.THREAD, { in: 9 * U, dash: .7 }); for (const kx of [-120, 120]) K.button(c, tvX + kx * U, sofaY - 20 * U, 11 * U, '#FFF6E0', { b, lw: 1.8 * U }); } c.fillStyle = rgba(INK, .15); c.fillRect(tvX - 190 * U, sofaY - 90 * U, 170 * U, 80 * U); K.books(c, tvX + 30 * U, sofaY - 20 * U, 150 * U, 4, { b, maxH: 70 * U }); K.tv(c, tvX, sofaY - 112 * U, 380 * U, 230 * U, t, { b, screen: o.tv || 'off' }); });
        M(c, R, tvX + 330 * U, sofaY, 200 * U, b => K.plant(c, tvX + 330 * U, sofaY + 4 * U, 260 * U, { kind: 'snake', pot: '#FFF6E0', b, t }));
        M(c, R, CX - 700 * U, sofaY, 200 * U, b => K.plant(c, CX - 690 * U, sofaY + 6 * U, 230 * U, { kind: 'leafy', pot: '#C06737', b, t, seed: 3 }));
        M(c, R, CX + 1500 * U, sofaY, 300 * U, b => K.armchair(c, CX + 1500 * U, sofaY, 300 * U, { b, col: '#9A4FBF' }));
      },
      fg: [
        [1.22, (c, R) => {
          const y = FLOOR + 70 * U, w = 560 * U;
          M(c, R, CX, y + 120 * U, w, b => { K.table(c, CX, y + 120 * U, w, 110 * U, { b, col: '#B67A30', d: 46 * U, button: '#C19428' }); const ty = y + 10 * U - 46 * U * .5;
            K.yarnBall(c, CX - 160 * U, ty - 24 * U, 24 * U, '#C84F44', { b, tail: [40 * U, 14 * U] });
            ellipse(c, CX + 120 * U, ty - 10 * U, 60 * U, 18 * U); fillStroke(c, K.bcol('#5390C5', b), L2);
            rrect(c, CX - 40 * U, ty - 14 * U, 90 * U, 18 * U, 6 * U); fillStroke(c, '#293252', L3); });
        }],
        [1.6, (c, R) => { if (o.noPlant) return; const x = CX - (LONG ? 860 : 640) * U; M(c, R, x, FLOOR + 260 * U, 400 * U, b => K.plant(c, x, FLOOR + 260 * U, 560 * U, { kind: 'monstera', pot: '#FFF6E0', b, t, seed: 5, col: '#549C6D' })); }],
      ],
    };
    const res = _h_interior(ctx, cam, t, o, S);
    res.spots.sofaL = [seats[0], sofaY + 6 * U]; res.spots.sofaR = [seats[seats.length - 1], sofaY + 6 * U];
    return res;
  };

  // ===================================================================================
  // kitchen (Patchwork): buttercream walls with a terracotta hex-tile backsplash, patchwork-square floor, teal-grey counters with
  //   stitched doors + button knobs, sky gingham cafe curtains, yarn-ball pendants, button clock, spool shelf, polka-dot cloth with
  //   the Patch star. Counters, sink under the window, stove, fridge, upper cabinets, table with a cloth and
  //   chairs, hanging lights, back door. o.fridge 0..1 open, o.stove true (burner on + steam), o.door 0..1,
  //   o.curtains 0..1, o.lamp (pendants lit), o.view
  //   spots: center, left, right, sink, stove, fridge, seatL, seatR (sitting behind the table: use over('table')), door
  SETS.kitchen = (ctx, cam, t, o = {}) => {
    const WB = _h_WB(), cy = WB + 30 * U, ch = 230 * U, cTop = cy - ch;
    const winW = 460 * U, winB = WB - 290 * U, winT = Math.max(_h_CEIL + 110 * U, winB - (LONG ? 400 : 470) * U);
    const cabB = WB - 520 * U, cabT = Math.max(_h_CEIL + 120 * U, WB - (LONG ? 880 : 1080) * U);
    const stoveX = CX + 370 * U, fridgeX = CX + 750 * U, tableX = CX - 560 * U, tableY = WB + 190 * U, doorX = CX - 1260 * U;
    const spots = {
      center: [CX + 120 * U, FLOOR], left: [CX - 260 * U, FLOOR], right: [CX + 460 * U, FLOOR], sink: [CX, FLOOR],
      stove: [stoveX, FLOOR], fridge: [fridgeX - 200 * U, FLOOR], seatL: [tableX - 120 * U, WB + 120 * U], seatR: [tableX + 120 * U, WB + 120 * U], door: [doorX, WB + 16 * U],
    };
    const drawTable = (c, R) => M(c, R, tableX, tableY, 420 * U, b => {
      K.table(c, tableX, tableY, 440 * U, 150 * U, { b, cloth: 'dots', clothCol: '#FFF6E0', check: '#5390C5', star: true, d: 44 * U, drop: 70 * U });
      const ty = tableY - 150 * U - 20 * U;
      ellipse(c, tableX + 100 * U, ty, 50 * U, 14 * U); fillStroke(c, K.bcol('#FFFFFF', b), L3);
      K.blob(c, [[tableX - 40 * U, ty - 22 * U, 22 * U], [tableX - 4 * U, ty - 26 * U, 20 * U], [tableX - 74 * U, ty - 20 * U, 18 * U]], K.bcol('#C6770B', b), L3);
      ellipse(c, tableX - 40 * U, ty, 66 * U, 16 * U); fillStroke(c, K.bcol('#4EA29A', b), L3);
    });
    const S = {
      spots, messKind: 'kitchen',
      wall: { col: LOOK.c('kitchen.wall', '#A5D65A'), pattern: 'dots', pcol: LOOK.c('kitchen.wallDots', '#9BD450'), psize: 80 * U, skirt: { h: 26 * U, col: '#E66637' }, crown: { col: '#FFFBF2' }, scallop: '#1C87AD', scallopDots: '#FFFBF2', ceil: '#9BD154', blockCol: '#F0DA6C', blockCol2: '#F09D73' },
      floor: { kind: 'patch', col: LOOK.c('kitchen.floor', '#E6C06A'), cols: LOOK.on() ? [LOOK.c('kitchen.floor', '#E6C06A'), LOOK.c('kitchen.floor2', '#E2B57C'), LOOK.c('kitchen.floor', '#E6C06A'), LOOK.c('kitchen.floor2', '#E0BA80')] : ['#E6C06A', '#EBA75E', '#E6C06A', '#E9B465'], size: 120 * U, dv: .38, blockCol: '#F09D73' },
      back: (c, R, V) => {
        // tiled backsplash
        for (const [a, b2] of [[CX - 780 * U, CX + 610 * U], [CX + 890 * U, CX + 1520 * U]]) {
          if (!K.vis(V, a, b2)) continue;
          const bk = R.bp((a + b2) / 2, cTop - 100 * U);
          c.fillStyle = K.bcol('#FFC8A8', bk); c.fillRect(a, cabB, b2 - a, cTop - cabB);
          // terracotta hex tiles (two tones) with cream grout
          c.save(); c.beginPath(); c.rect(a, cabB, b2 - a, cTop - cabB); c.clip();
          const hr = 30 * U, hw = hr * Math.sqrt(3), tiles = [[], []];
          for (let j = 0, y = cabB; y < cTop + hr; y += hr * 1.5, j++) for (let x = a - hw + (j & 1) * hw / 2; x < b2 + hw; x += hw) tiles[hash1(Math.round(x / hw) * 3.7 + j * 9.1) > .7 ? 1 : 0].push([x, y]);
          tiles.forEach((list, k) => { c.beginPath(); for (const [x, y] of list) for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + Math.PI / 6, px = x + Math.cos(an) * (hr - 3 * U), py = y + Math.sin(an) * (hr - 3 * U); i ? c.lineTo(px, py) : c.moveTo(px, py); } c.fillStyle = K.bcol(k ? LOOK.c('kitchen.tileA', '#E6592E') : LOOK.c('kitchen.tileB', '#FA935F'), bk); c.fill(); });
          c.restore();
          c.strokeStyle = INK; c.lineWidth = L3; c.strokeRect(a, cabB, b2 - a, cTop - cabB);
        }
        M(c, R, CX, winB, winW, b => K.window(c, cam, t, R, CX - winW / 2, winT, winW, winB - winT, { b, view: o.view || 'garden', panes: [2, 2], curtains: { col: '#FA7655', pattern: 'gingham', open: o.curtains ?? 1, over: 44 * U, drop: winB - winT + 40 * U, valance: '#1C87AD', tie: '#FFF6E0' }, sill: true, seed: R.seed + 2 }));
        applyCam(c, cam, PW);
        for (let i = 0; i < 3; i++) { const px = CX - 120 * U + i * 120 * U; M(c, R, px, winB + 30 * U, 60 * U, b => K.plant(c, px, winB + 6 * U, 70 * U, { kind: i === 1 ? 'snake' : 'round', pot: ['#C06737', '#FFF6E0', '#5390C5'][i], b, t, seed: i })); }
        if (K.vis(V, CX - 800 * U, CX - 260 * U)) M(c, R, CX - 520 * U, cabB, 500 * U, b => K.cabinets(c, CX - 780 * U, CX - 290 * U, cabT, cabB - cabT, { b, seed: 3, top: true, col: '#FFFBF2' }));
        if (K.vis(V, fridgeX - 160 * U, CX + 1520 * U)) { M(c, R, fridgeX, cabB, 300 * U, b => K.cabinets(c, fridgeX - 140 * U, fridgeX + 140 * U, cabT, cabB - 30 * U - cabT, { b, seed: 5, col: '#FFFBF2' })); M(c, R, CX + 1200 * U, cabB, 600 * U, b => K.cabinets(c, CX + 890 * U, CX + 1520 * U, cabT, cabB - cabT, { b, seed: 8, top: true, col: '#FFFBF2' })); }
        // hood over the stove
        M(c, R, stoveX, cabB, 260 * U, b => { const hy = cabB + 20 * U; panel(c, stoveX - 40 * U, cabT - 40 * U, 80 * U, hy - cabT, K.bcol('#D9DEE8', b), { r: 0, lw: L2 }); c.beginPath(); if (b > .5) c.rect(stoveX - 130 * U, hy - 30 * U, 260 * U, 80 * U); else { c.moveTo(stoveX - 60 * U, hy - 30 * U); c.lineTo(stoveX + 60 * U, hy - 30 * U); c.lineTo(stoveX + 135 * U, hy + 50 * U); c.lineTo(stoveX - 135 * U, hy + 50 * U); c.closePath(); } fillStroke(c, K.bcol('#E4E8EF', b), L2); c.fillStyle = rgba(INK, .2); c.fillRect(stoveX - 120 * U, hy + 40 * U, 240 * U, 10 * U); });
        // clock + calendar
        { const kx = LONG ? CX - 960 * U : CX, ky = LONG ? WB - 470 * U : winT - 150 * U; M(c, R, kx, ky, 120 * U, b => K.clock(c, kx, ky, LONG ? 62 * U : 76 * U, _h_hours(o), { b, rim: '#4EA29A' })); }
        // spool shelf: a rack of thread spools beside the window
        { const sx = CX + 310 * U, sy = winB - 40 * U; if (!LONG && K.vis(V, sx - 150 * U, sx + 150 * U)) M(c, R, sx, sy, 200 * U, b => { K.shelf(c, sx - 110 * U, sy, 220 * U, 5, { b, items: [], col: '#B67A30', trim: '#C84F44' }); ['#C84F44', '#5390C5', '#C19428', '#9267AD'].forEach((tc, i) => K.spool(c, sx - 75 * U + i * 50 * U, sy + 16 * U, 38 * U, 56 * U, '#C18F49', tc, { b, lw: L3 })); }); }
        if (K.vis(V, doorX - 200 * U, doorX + 200 * U)) M(c, R, doorX, WB, 300 * U, b => K.door(c, doorX, WB, 250 * U, 560 * U, { b, open: o.door || 0, col: '#7EBB97', window: true, beyond: R.tod.night >= 1 ? '#111D66' : '#549FC8', light: null }));
      },
      floorFx: (c, F, R) => { K.windowLight(c, F, R, cam, CX - winW / 2 + 20 * U, winW - 40 * U, winT + 20 * U, winB - 20 * U, { va: .3 }); },
      main: (c, R) => {
        // counters, sink, stove, fridge
        M(c, R, CX - 260 * U, cy, 900 * U, b => { const top = K.counter(c, CX - 780 * U, CX + 260 * U, cy, ch, { b, col: '#1C87AD', top: '#FFF6E0' }); K.sink(c, CX, top, 200 * U, { b });
          rrect(c, CX - 640 * U, top - 100 * U, 90 * U, 100 * U, 20 * U * (1 - b)); fillStroke(c, 'rgba(225,242,250,.9)', L3); rrect(c, CX - 646 * U, top - 116 * U, 102 * U, 22 * U, 6 * U); fillStroke(c, K.bcol('#C03428', b), L3); rrect(c, CX - 630 * U, top - 72 * U, 70 * U, 22 * U, 4 * U); fillStroke(c, '#CFBD91', 1.6 * U); text(c, 'COOKIES', CX - 595 * U, top - 61 * U, 11 * U, INK, INK, 0, UIF, 700);
          for (let k = 0; k < 3; k++) { circle(c, CX - 600 * U + (k - 1) * 22 * U, top - 24 * U - (k % 2) * 8 * U, 14 * U); fillStroke(c, '#AD621D', 1.6 * U); }
          K.blob(c, [[CX - 430 * U, top - 26 * U, 22 * U], [CX - 395 * U, top - 30 * U, 20 * U], [CX - 465 * U, top - 24 * U, 18 * U]], K.bcol('#C02014', b), L3); ellipse(c, CX - 430 * U, top - 6 * U, 66 * U, 16 * U); fillStroke(c, K.bcol('#FFFFFF', b), L3);
          rrect(c, CX + 140 * U, top - 64 * U, 80 * U, 64 * U, 12 * U * (1 - b)); fillStroke(c, K.bcol('#C03428', b), L3); rrect(c, CX + 152 * U, top - 78 * U, 20 * U, 16 * U, 3 * U); fillStroke(c, '#293252', L3); rrect(c, CX + 186 * U, top - 78 * U, 20 * U, 16 * U, 3 * U); fillStroke(c, '#293252', L3); });
        M(c, R, stoveX, cy, 240 * U, b => K.stove(c, stoveX, cy, 220 * U, ch + 4 * U, t, { b, on: !!o.stove }));
        M(c, R, CX + 540 * U, cy, 140 * U, b => { const top = K.counter(c, CX + 480 * U, CX + 610 * U, cy, ch, { b, door: 120 * U, col: '#1C87AD', top: '#FFF6E0' }); c.beginPath(); c.moveTo(CX + 510 * U, top); c.quadraticCurveTo(CX + 505 * U, top - 70 * U, CX + 545 * U, top - 70 * U); c.quadraticCurveTo(CX + 585 * U, top - 70 * U, CX + 580 * U, top); c.closePath(); fillStroke(c, K.bcol('#C02916', b), L3); });
        M(c, R, fridgeX, cy, 300 * U, b => K.fridge(c, fridgeX, cy, 270 * U, 560 * U, t, { b, open: o.fridge || 0, col: '#FFF6E0' }));
        if (Math.abs(CX + 1200 * U - cam.x) < W * 2) M(c, R, CX + 1200 * U, cy, 600 * U, b => { const top = K.counter(c, CX + 890 * U, CX + 1520 * U, cy, ch, { b, col: '#1C87AD', top: '#FFF6E0' }); panel(c, CX + 1180 * U, top - 150 * U, 240 * U, 150 * U, K.bcol('#F2F4F7', b), { r: 10 * U * (1 - b), lw: L2 }); rrect(c, CX + 1196 * U, top - 134 * U, 160 * U, 118 * U, 6 * U); fillStroke(c, '#212840', L3); rrect(c, CX + 960 * U, top - 70 * U, 120 * U, 70 * U, 14 * U * (1 - b)); fillStroke(c, K.bcol('#8D9DB1', b), L3); });
        // chairs + table
        for (const sx of [-120, 120]) M(c, R, tableX + sx * U, WB + 125 * U, 120 * U, b => K.chair(c, tableX + sx * U, WB + 125 * U, 120 * U, { b, col: '#B67A30', cushion: '#C84F44' }));
        drawTable(c, R);
      },
      over: { table: drawTable },
      fg: [
        [1.15, (c, R) => { for (const lx of [tableX, CX + 120 * U]) M(c, R, lx, WB - 470 * U, 160 * U, b => K.lamp(c, lx, WB - 470 * U, { kind: 'pendant', top: _h_CEIL - 900 * U, lit: R.lit, b, t, col: lx === tableX ? '#C84F44' : '#C19428', coneH: 380 * U })); }],
        [1.55, (c, R) => { const x = CX + (LONG ? 860 : 560) * U, y = FLOOR + 300 * U; M(c, R, x, y, 200 * U, b => { const sc = K.bcol('#C19428', b); for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(x + sx * 60 * U, y - 160 * U); c.lineTo(x + sx * 90 * U, y); c.lineTo(x + sx * 70 * U, y); c.lineTo(x + sx * 44 * U, y - 160 * U); c.closePath(); fillStroke(c, darken(sc, .06), L2); } rrect(c, x - 80 * U, y - 90 * U, 160 * U, 18 * U, 6 * U); fillStroke(c, darken(sc, .1), L2); K.cube(c, x - 110 * U, y - 150 * U, 220 * U, 36 * U, 40 * U, sc, { b, vx: x }); }); }],
      ],
    };
    return _h_interior(ctx, cam, t, o, S);
  };

  // ===================================================================================
  // bedroom (Patchwork): periwinkle walls with a tiny white star print, herringbone floor, quilted bed with a patch headboard
  //   (gold Patch star), sky polka-dot curtains, thread string lights, sewing-box toy chest, scalloped lilac rug.
  //   Kid's bedroom with bed (o.bunk true -> bunk bed), nightstand with lamp + digital clock, desk with a
  //   monitor (o.screen 'off'|'on'|fn), shelves, posters, rug, window, toy chest, closet door.
  //   o.door 0..1, o.curtains 0..1, o.lamp, o.clock (hours), o.view, o.blanket (colour)
  //   spots: bed (sit up in bed; over('bed')), bedTop/bedBottom (bunk; over('bunkTop'|'bunkBottom')), center, left, right,
  //          desk, window, door, nightstand
  SETS.bedroom = (ctx, cam, t, o = {}) => {
    const WB = _h_WB(), bedX = CX - 250 * U, nsX = CX - 600 * U, winX = CX + 300 * U, winW = 380 * U, deskX = CX + 800 * U, doorX = CX - 1040 * U;
    const winB = WB - 300 * U, winT = Math.max(_h_CEIL + 130 * U, winB - (LONG ? 400 : 520) * U);
    const bunk = !!o.bunk, bunkY = FLOOR - 40 * U;
    const hrs = _h_hours(o), hh = Math.floor(hrs) % 12 || 12, mm = Math.round((hrs % 1) * 60);
    const spots = { center: [CX + 250 * U, FLOOR], left: [CX + 40 * U, FLOOR], right: [CX + 460 * U, FLOOR], desk: [deskX - 40 * U, FLOOR], window: [winX, FLOOR], door: [doorX, WB + 16 * U], nightstand: [nsX, FLOOR] };
    const bedArgs = [bedX, WB + 10 * U, FLOOR - 20 * U, 440 * U];
    spots.bed = [bedX, (WB + 10 * U - 120 * U + FLOOR - 20 * U - 100 * U) / 2 + 40 * U];
    if (bunk) { spots.bedTop = [bedX - 520 * U * .12, bunkY - 610 * U + 62 * U]; spots.bedBottom = [bedX - 520 * U * .12, bunkY - 130 * U + 62 * U]; spots.bed = spots.bedBottom; }
    const blanketCol = o.blanket || '#C84F44';
    // o.bedSquash: -1..1, the mattress squashes (>0) when a jumper lands / pushes off and stretches on the rebound;
    // o.bedGlow: 0..1 the jump-pad charge (a green glow rises through the blanket)
    const bedSq = (c, fn) => { const q = o.bedSquash || 0, gl = o.bedGlow || 0; c.save(); if (q) { const by = FLOOR - 20 * U; c.translate(bedX, by); c.scale(1 + q * .1, 1 - q * .22); c.translate(-bedX, -by); } fn(); if (gl > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .45 * gl; const gr = c.createRadialGradient(bedX, WB - 40 * U, 10 * U, bedX, WB - 40 * U, 300 * U); gr.addColorStop(0, '#8DFF6A'); gr.addColorStop(1, 'rgba(141,255,106,0)'); c.fillStyle = gr; c.fillRect(bedX - 320 * U, WB - 340 * U, 640 * U, 420 * U); c.restore(); } c.restore(); };
    const S = {
      spots, messKind: 'toys',
      // colour rule (bible/10): the hero's hoodie is blue, so by day his room is warm sunflower / coral (its
      // complement) and he jumps off it; at night the room turns cool periwinkle.
      wall: Object.assign({ pattern: 'starprint', pcol: LOOK.c('bedroom.stars', '#FFFFFF'), psize: 90 * U, skirt: { h: 30 * U, col: '#FFFBF2' }, crown: { col: '#FFFBF2' }, scallop: LOOK.c('bedroom.scallop', '#9EDB42'), scallopDots: '#FFFBF2' },
        LOOK.on() && o.wain !== false ? { wain: { h: (LONG ? 250 : 300) * U, col: o.time === 'night' ? '#5B6FB8' : LOOK.c('bedroom.wain', '#7DB9BE'), panels: true, rail: LOOK.c('bedroom.wainRail', '#FFF6E6') } } : {},
        o.time === 'night' ? { col: '#8277E6', ceil: '#715CDB', blockCol: '#7896F0', blockCol2: '#A481F0' } : { col: LOOK.c('bedroom.wall', '#FFC24D'), ceil: LOOK.c('bedroom.ceil', '#F7A63C'), blockCol: '#FFAE5C', blockCol2: '#FFD66B' }),
      floor: { kind: 'herringbone', col: LOOK.c('bedroom.floor', '#D19147'), col2: LOOK.c('bedroom.floor2', '#B2662B'), blockCol: o.time === 'night' ? '#59B5EB' : '#6FD3B4' },
      back: (c, R, V) => {
        M(c, R, winX, winB, winW, b => K.window(c, cam, t, R, winX - winW / 2, winT, winW, winB - winT, { b, view: o.view || 'garden', panes: [2, 2], curtains: { col: LOOK.c('bedroom.curtain', '#95D640'), pattern: 'dots', open: o.curtains ?? 1, over: 60 * U, tie: '#FFC23A' }, seed: R.seed + 4, dogX: .25 }));
        applyCam(c, cam, PW);
        // thread string lights with little star bulbs across the wall
        { const ly = LONG ? winT - 40 * U : winT - 120 * U; M(c, R, CX, ly, 900 * U, b => { K.threadLights(c, CX - 1250 * U, ly - 30 * U, winX - winW / 2 - 70 * U, ly, 90 * U, { lit: R.lit, b, n: 12 }); K.threadLights(c, winX + winW / 2 + 70 * U, ly, CX + 1300 * U, ly - 30 * U, 90 * U, { lit: R.lit, b, n: 12 }); }); }
        // posters + shelf
        M(c, R, CX - 800 * U, WB - 560 * U, 220 * U, b => K.poster(c, CX - 900 * U, WB - 700 * U, 200 * U, 280 * U, { kind: 'rocket', b, tilt: K.tiltOf(R, 0) - .03 }));
        M(c, R, bedX, WB - 560 * U, 260 * U, b => K.poster(c, bedX - 130 * U, WB - (LONG ? 640 : 700) * U, 260 * U, 190 * U, { kind: 'game', b, tilt: K.tiltOf(R, 1) + .02 }));
        M(c, R, nsX, WB - 380 * U, 260 * U, b => K.shelf(c, nsX - 125 * U, WB - 330 * U, 250 * U, 6, { b, items: ['trophy', 'toy'], t, col: '#B67A30', trim: '#C84F44' }));
        if (!LONG) M(c, R, CX - 100 * U, WB - 1000 * U, 300 * U, b => K.poster(c, CX - 215 * U, WB - 1080 * U, 230 * U, 160 * U, { kind: 'star', b, title: 'DREAM BIG' }));
        // shelves above the desk
        if (K.vis(V, deskX - 300 * U, deskX + 300 * U)) { M(c, R, deskX, WB - 520 * U, 340 * U, b => K.shelf(c, deskX - 170 * U, WB - 560 * U, 340 * U, 9, { b, items: ['books', 'globe', 'plant'], t, col: '#B67A30' })); M(c, R, deskX, WB - 780 * U, 340 * U, b => K.shelf(c, deskX - 170 * U, WB - 820 * U, 340 * U, 12, { b, items: ['books', 'books', 'trophy'], t, col: '#B67A30', trim: '#5390C5' })); }
        if (K.vis(V, doorX - 200 * U, doorX + 200 * U)) M(c, R, doorX, WB, 300 * U, b => K.door(c, doorX, WB, 250 * U, 560 * U, { b, open: o.door || 0, col: '#FFFBF2', beyond: '#C19F6E', light: R.tod.night >= .4 ? '#CF9C4B' : null, sign: 'KEEP OUT', patch: '#9267AD' }));
        if (K.vis(V, CX - 1400 * U, CX - 1100 * U)) M(c, R, CX - 1300 * U, WB - 500 * U, 200 * U, b => K.poster(c, CX - 1380 * U, WB - 640 * U, 170 * U, 230 * U, { kind: 'science', b }));
      },
      floorFx: (c, F, R) => {
        K.windowLight(c, F, R, cam, winX - winW / 2 + 20 * U, winW - 40 * U, winT + 20 * U, winB - 20 * U, {});
        K.rug(c, F, CX + 250 * U, .8, 360 * U, .34, { col: LOOK.c('bedroom.rug', '#A1DB4B'), col2: '#FFFFFF', b: R.bp(CX + 250 * U, FLOOR - 50 * U), inner: true, innerCol: '#FFF6E0' });
        if (R.tod.night >= .4) K.doorLight(c, F, doorX, 250 * U, o.door || 0, '#CF9C4B', .4);
        if (o.lava) SETKIT.lavaFloor(c, F, R, o.lava, t, { from: o.lavaFrom ?? (CX + 250 * U), seed: R.seed });
      },
      main: (c, R) => {
        // nightstand with lamp and clock
        M(c, R, nsX, WB + 40 * U, 160 * U, b => { K.cube(c, nsX - 70 * U, WB + 40 * U, 140 * U, 150 * U, 30 * U, '#C19428', { b }); panel(c, nsX - 56 * U, WB - 90 * U, 112 * U, 50 * U, K.bcol('#C6A141', b), { r: 6 * U * (1 - b), lw: L3 }); K.button(c, nsX, WB - 65 * U, 11 * U, '#FFF6E0', { b, lw: 1.8 * U }); if (b <= .5) K.stitchRect(c, nsX - 70 * U, WB - 110 * U, 140 * U, 150 * U, 4 * U, K.THREAD, { in: 8 * U, dash: .7 }); K.lamp(c, nsX - 30 * U, WB - 110 * U - 15 * U, { kind: 'table', lit: R.lit, b, h: 130 * U, base: '#9267AD', col: '#FFF6E0', trim: '#5390C5' }); K.digital(c, nsX + 38 * U, WB - 125 * U, 70 * U, 44 * U, `${hh}:${String(mm).padStart(2, '0')}`, { b }); });
        // desk with monitor, lamp, pencil cup, pushed-in chair
        if (Math.abs(deskX - cam.x) < W * 2) M(c, R, deskX, WB + 40 * U, 380 * U, b => {
          const top = K.desk(c, deskX, WB + 40 * U, 380 * U, 200 * U, { b, col: '#C19428' });
          K.monitor(c, deskX - 30 * U, top + 6 * U, 210 * U, 140 * U, t, { b, screen: o.screen || (R.tod.night >= .4 ? 'on' : 'off') });
          K.lamp(c, deskX + 130 * U, top + 4 * U, { kind: 'desk', lit: R.lit, b, h: 150 * U, dir: -1, col: '#4EA29A', base: '#4EA29A' });
          rrect(c, deskX - 170 * U, top - 50 * U, 40 * U, 50 * U, 6 * U); fillStroke(c, K.bcol('#2C6CC0', b), L3); for (let k = 0; k < 3; k++) seg(c, deskX - 160 * U + k * 10 * U, top - 50 * U, deskX - 166 * U + k * 14 * U, top - 82 * U, 5 * U, ['#C69934', '#C02916', '#5DAE6F'][k]);
          // chair back (pushed in, back to camera)
          panel(c, deskX - 110 * U, WB - 40 * U, 160 * U, 150 * U, K.bcol('#5390C5', b), { r: 40 * U * (1 - b), lw: L2, gloss: true }); if (b <= .5) { K.stitchRect(c, deskX - 110 * U, WB - 40 * U, 160 * U, 150 * U, 40 * U, K.THREAD, { in: 10 * U, dash: .7 }); K.patch(c, deskX - 30 * U, WB + 30 * U, 26 * U, 'star', '#F0DA6C', { b }); } rrect(c, deskX - 40 * U, WB + 110 * U, 20 * U, 40 * U, 4 * U); fillStroke(c, '#293252', L3);
        });
        if (Math.abs(CX + 1180 * U - cam.x) < W * 2) M(c, R, CX + 1180 * U, WB + 60 * U, 260 * U, b => K.toyChest(c, CX + 1180 * U, WB + 60 * U, 240 * U, 150 * U, { b, col: '#4EA29A' }));
        if (bunk) M(c, R, bedX, bunkY, 520 * U, b => K.bunk(c, bedX, bunkY, 520 * U, { b, star: LONG, col: '#5390C5', wood: '#C19428', col2: blanketCol }));
        else M(c, R, bedX, FLOOR - 20 * U, 440 * U, b => bedSq(c, () => K.bed(c, ...bedArgs, { b, col: blanketCol, wood: '#C19428', star: LONG, pattern: 'stars', sitY: spots.bed[1] })));
      },
      over: {
        bed: (c, R) => { if (bunk) M(c, R, bedX, bunkY, 520 * U, b => K.bunk(c, bedX, bunkY, 520 * U, { b, star: LONG, col: '#5390C5', wood: '#C19428', col2: blanketCol, part: 'bottom' })); else M(c, R, bedX, FLOOR - 20 * U, 440 * U, b => bedSq(c, () => K.bed(c, ...bedArgs, { b, col: blanketCol, wood: '#C19428', star: LONG, pattern: 'stars', part: 'blanket', sitY: spots.bed[1] }))); },
        bunkTop: (c, R) => M(c, R, bedX, bunkY, 520 * U, b => K.bunk(c, bedX, bunkY, 520 * U, { b, star: LONG, col: '#5390C5', wood: '#C19428', col2: blanketCol, part: 'top' })),
        bunkBottom: (c, R) => M(c, R, bedX, bunkY, 520 * U, b => K.bunk(c, bedX, bunkY, 520 * U, { b, star: LONG, col: '#5390C5', wood: '#C19428', col2: blanketCol, part: 'bottom' })),
      },
      fg: [
        [1.55, (c, R) => { const x = CX - (LONG ? 800 : 520) * U, y = FLOOR + 290 * U; M(c, R, x, y, 240 * U, b => { c.save(); c.translate(x, y); c.scale(2.6, 2.6); K.item(c, 'teddy', 5, b); c.restore(); }); }],
      ],
    };
    return _h_interior(ctx, cam, t, o, S);
  };

  // generic exterior: sky + far layers (blurred by depth), then ground + props sharp, then foreground.
  //   S: { far(c, R) (p < .75, inside the blurred layer), farP, ground(c, R) (main, screen/world), main(c, R), fg, over, spots, clouds }
  function _h_exterior(ctx, cam, t, o, S) {
    const R = K.ctx(cam, t, o, S);
    K.at(ctx, cam, S.farP || .7, c => {
      K.skyFill(c, cam, R, -H * .1, S.horizon ?? FLOOR - 300 * U, .1);
      K.skyBodies(c, cam, t, R, { x: -W * .1, y: 0, w: W * 1.2, h: (S.horizon ?? FLOOR - 300 * U) * .9 }, { clouds: S.clouds ?? 4, sunR: 64 * U, cloudScale: LONG ? .55 : .8, stars: 70, p: .1 });
      if (S.far) S.far(c, R);
    });
    ctx.save(); if (S.main) S.main(ctx, R); ctx.restore();
    const fgs = S.fg || [];
    return {
      floor: FLOOR, spots: S.spots, bounds: [CX - 1.1 * W, CX + 1.1 * W], R,
      fg: c => { for (const [p, fn] of fgs) K.at(c, cam, p, lc => { applyCam(lc, cam, p); fn(lc, R); }); },
      over: (c, name) => { const fn = S.over && S.over[name]; if (!fn) return; c.save(); applyCam(c, cam, 1); fn(c, R); c.restore(); },
    };
  }
  SETKIT._exterior = _h_exterior;
  // grass(ctx, F, R, u0, u1, v0, v1, col, o) lawn on a ground plane with mowing stripes and tufts (screen space)
  function _h_grass(c, F, R, u0, u1, v0, v1, col, o = {}) {
    SCREEN(c); c.beginPath(); K.quadF(c, F, u0, v0, u1, v1);
    const a = F(CX, v0), b2 = F(CX, v1), g = c.createLinearGradient(0, a[1], 0, b2[1]); g.addColorStop(0, darken(col, .06)); g.addColorStop(1, lighten(col, .05)); c.fillStyle = g; c.fill();
    if (o.stripes !== false) { c.beginPath(); for (let v = v0, i = 0; v < v1; v += .16, i++) if (i % 2) K.quadF(c, F, u0, v, u1, Math.min(v1, v + .16)); c.fillStyle = rgba(lighten(col, .3), .18); c.fill(); }
    // tufts
    const r = rng(o.seed || 7), V = K.view(F.cam, 1, 100 * U); c.beginPath();
    for (let i = 0; i < (o.n || 90); i++) {
      const u = lerp(Math.max(u0, V.x0 - 200 * U), Math.min(u1, V.x1 + 200 * U), r()), v = lerp(v0 + .05, v1, r()), s = F(u, v), z = s[2] * (6 + 5 * r()) * U;
      c.moveTo(s[0] - z, s[1]); c.lineTo(s[0] - z * .5, s[1] - z * 1.4); c.lineTo(s[0], s[1] - z * .3); c.lineTo(s[0] + z * .5, s[1] - z * 1.6); c.lineTo(s[0] + z, s[1]);
    }
    c.fillStyle = darken(col, .18); c.fill();
    if (R.k > 0) K.floorTiles(c, F, R, '#19AC2A', 130 * U, u0, u1);
  }

  // ===================================================================================
  // backyard (Patch Lane garden): round-top stitched fence in cream, soft lawn, candy-pink house wall with an arched door,
  //   thread string lights + ribbon bunting, coral doghouse with the Patch star, topiary, patchwork patio.
  //   Wooden fence, lawn, house back wall with door + window, tree with a tire swing, flower beds,
  //   doghouse, grill, string lights (lit at evening/night). o.door 0..1, o.lamp, o.dogName
  //   spots: center, left, right, door (on the back step), doghouse (dog), tree, swing, grill
  SETS.backyard = (ctx, cam, t, o = {}) => {
    const fenceY = FLOOR - 330 * U, houseR = CX - 250 * U, doorX = CX - 430 * U, treeX = CX + 700 * U, dogX = CX + 400 * U, grillX = CX + 1050 * U;
    const spots = { center: [CX, FLOOR], left: [CX - 300 * U, FLOOR], right: [CX + 300 * U, FLOOR], door: [doorX, FLOOR - 40 * U], doghouse: [dogX - 190 * U, FLOOR - 40 * U], tree: [treeX - 120 * U, FLOOR - 40 * U], swing: [treeX + 60 * U, FLOOR - 30 * U], grill: [grillX - 140 * U, FLOOR] };
    const S = {
      spots, horizon: fenceY,
      far: (c, R) => {
        const b = R.skyB;
        applyCam(c, cam, .25); K.hills(c, -2 * W, 3 * W, fenceY - 40 * U, 200 * U, b > .5 ? '#8ADB58' : '#8ED868', R.seed, { b });
        applyCam(c, cam, .4); K.treeLine(c, -2 * W, 3 * W, fenceY - 120 * U, 200 * U, '#25855D', R.seed + 1, b);
        // neighbour roofs over the fence
        const V = K.view(cam, .5, 300 * U); applyCam(c, cam, .5);
        for (let i = -6; i < 10; i++) { const x = CX + i * 700 * U; if (!K.vis(V, x - 400 * U, x + 400 * U)) continue; K.house(c, x, fenceY + 40 * U, 420 * U, 280 * U, 40 + i, { b: R.bp(x, fenceY), far: true, lit: R.tod.night >= .4 ? .5 : 0 }); }
        // back fence
        applyCam(c, cam, .7); const V2 = K.view(cam, .7, 100 * U);
        c.fillStyle = '#5EBF48'; c.fillRect(V2.x0, fenceY - 10 * U, V2.x1 - V2.x0, 400 * U);
        K.fence(c, V2.x0, V2.x1, fenceY + 6 * U, 300 * U, { kind: 'wood', col: '#E6AD57', b: R.bp(CX, fenceY - 150 * U) });
      },
      main: (c, R) => {
        const F = K.plane(cam, { y0: fenceY, p0: .7, y1: FLOOR, p1: 1, k0: .82, k1: 1 });
        _h_grass(c, F, R, -2 * W, 3 * W, 0, F.vmax, '#6FCC4E', { n: 140 });
        // patio by the house
        SCREEN(c); c.beginPath(); K.polyF(c, F, [[-2 * W, .25], [F.u(houseR + 60 * U, .25), .25], [houseR + 220 * U, F.vmax], [-2 * W, F.vmax]]); c.fillStyle = '#F7BC8F'; c.fill();
        c.beginPath(); for (let v = .45; v < F.vmax; v += .35) { const a = F(-2 * W, v), b2 = F(houseR + 60 * U + v * 60 * U, v); c.moveTo(a[0], a[1]); c.lineTo(b2[0], b2[1]); } for (let u = houseR - 1400 * U; u < houseR + 100 * U; u += 200 * U) { const a = F(u, .25), b2 = F(u + 60 * U, F.vmax); c.moveTo(a[0], a[1]); c.lineTo(b2[0], b2[1]); } c.save(); c.setLineDash([9 * U, 8 * U]); c.lineWidth = 2.6 * U * F(CX, 1)[2]; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(); c.restore();
        K.mess(c, F, R, { kind: 'yard', v0: .3, u0: CX - W * .6, u1: CX + W });
        // flower beds along the fence
        const V = K.view(cam, .75, 200 * U); applyCam(c, cam, .75);
        for (let i = -5; i < 9; i++) { const x = CX + i * 360 * U + 100 * U; if (x < houseR - 100 * U || !K.vis(V, x - 200 * U, x + 200 * U)) continue; M(c, R, x, fenceY + 40 * U, 300 * U, b => (i % 3 === 1 ? K.tree(c, x, fenceY + 40 * U, 150 * U, i + 3, { b, t, kind: 'topiary', col: '#58AA68', pot: '#C84F44' }) : K.bush(c, x, fenceY + 40 * U, 300 * U, 120 * U, i + 3, { flowers: true, b, col: i % 2 ? '#58A75E' : '#5AAD61' }))); }
        // tree + tire swing
        applyCam(c, cam, .85);
        M(c, R, treeX, FLOOR - 120 * U, 600 * U, b => {
          K.tree(c, treeX, FLOOR - 120 * U, 560 * U, 3, { b, t, kind: 'round', col: '#58AA68', trunk: '#A3652A' });
          const sw = Math.sin(t * 1.6) * .12, ax = treeX + 170 * U, ay = FLOOR - 120 * U - 470 * U;
          c.save(); c.translate(ax, ay); c.rotate(sw); seg(c, 0, 0, 0, 300 * U, 4 * U, INK); c.translate(0, 340 * U);
          if (b > .5) { rrect(c, -50 * U, -40 * U, 100 * U, 80 * U, 4 * U); fillStroke(c, '#564F86', L2); rrect(c, -24 * U, -18 * U, 48 * U, 36 * U, 2 * U); c.fillStyle = '#6FCC4E'; c.fill(); }
          else { K.button(c, 0, 0, 50 * U, '#5390C5', { thread: '#FFFBF2' }); }
          c.restore();
        });
        // house back wall
        applyCam(c, cam, .9);
        const V3 = K.view(cam, .9, 100 * U);
        if (K.vis(V3, -3 * W, houseR)) M(c, R, houseR - 300 * U, FLOOR - 40 * U, 600 * U, b => {
          const x0 = Math.max(V3.x0, -3 * W), wy = FLOOR - 40 * U, top = Math.min(V3.y0 - 10 * U, wy - 1200 * U);
          panel(c, x0 - 20 * U, top, houseR - x0 + 20 * U, wy - top, K.bcol('#ED80BA', b), { r: 0, lw: L2 });
          if (b <= .5) { c.save(); c.beginPath(); c.rect(x0 - 20 * U, top, houseR - x0 + 20 * U, wy - top); c.clip(); K.quilt(c, x0 - 20 * U, Math.max(top, V3.y0 - 40 * U), houseR - x0 + 20 * U, wy - Math.max(top, V3.y0 - 40 * U), 110 * U, rgba('#FFFBF2', .55), { tufts: '#E0578E' }); c.restore(); }
          rrect(c, houseR - 26 * U, top, 26 * U, wy - top, 2 * U); fillStroke(c, K.bcol('#FFFBF2', b), L2);
          K.door(c, doorX, wy - 40 * U, 230 * U, 470 * U, { b, open: o.door || 0, col: '#4EA29A', window: true, beyond: '#C7AD80', light: R.tod.night >= .4 ? '#CF9C4B' : null });
          K.cube(c, doorX - 190 * U, wy, 380 * U, 40 * U, 30 * U, '#C1AD92', { b, vx: CX });
          K.win(c, doorX - 470 * U, wy - 440 * U, 220 * U, 220 * U, { lit: R.tod.night >= .4, b, shutters: '#9267AD', box: true });
          K.yarnBall(c, doorX + 170 * U, wy - 420 * U, 30 * U, '#C19428', { b, lit: R.lit }); seg(c, doorX + 170 * U, wy - 450 * U, doorX + 170 * U, wy - 520 * U, 3 * U);
        });
        // string lights from the house to the tree
        applyCam(c, cam, .88);
        if (o.lights !== false) { const ax = houseR, ay = FLOOR - 820 * U, bx = treeX - 40 * U, by = FLOOR - 700 * U; M(c, R, (ax + bx) / 2, ay, 600 * U, b => { K.threadLights(c, ax, ay, bx, by, 120 * U, { lit: R.lit, b, n: 16 }); K.bunting(c, ax, ay + 110 * U, bx, by + 90 * U, 80 * U, { b, n: 10, h: 60 * U }); }); }
        // doghouse + grill at the subject plane
        applyCam(c, cam, 1);
        M(c, R, dogX, FLOOR - 90 * U, 280 * U, b => K.doghouse(c, dogX, FLOOR - 90 * U, 270 * U, { b, name: o.dogName || 'BUTTON', star: true }));
        M(c, R, dogX + 200 * U, FLOOR - 70 * U, 60 * U, b => { ellipse(c, dogX + 200 * U, FLOOR - 76 * U, 34 * U, 12 * U); fillStroke(c, K.bcol('#5390C5', b), L3); ellipse(c, dogX + 200 * U, FLOOR - 80 * U, 22 * U, 6 * U); c.fillStyle = '#AD621D'; c.fill(); });
        if (Math.abs(grillX - cam.x) < W * 2) M(c, R, grillX, FLOOR - 20 * U, 200 * U, b => { const gc = K.bcol('#293252', b); for (const sx of [-1, 1]) seg(c, grillX, FLOOR - 160 * U, grillX + sx * 60 * U, FLOOR - 20 * U, 8 * U, INK); c.beginPath(); if (b > .5) c.rect(grillX - 90 * U, FLOOR - 250 * U, 180 * U, 100 * U); else { c.moveTo(grillX - 95 * U, FLOOR - 200 * U); c.arc(grillX, FLOOR - 200 * U, 95 * U, Math.PI, 0); c.closePath(); } fillStroke(c, gc, L2); c.beginPath(); if (b <= .5) { c.moveTo(grillX - 95 * U, FLOOR - 200 * U); c.arc(grillX, FLOOR - 200 * U, 95 * U, 0, Math.PI); c.closePath(); fillStroke(c, gc, L2); } rrect(c, grillX - 110 * U, FLOOR - 206 * U, 220 * U, 14 * U, 5 * U); fillStroke(c, '#99A7BA', L3); });
        if (R.tod.night >= .4) { const FD = K.plane(cam, { y0: FLOOR - 40 * U, p0: .9, y1: FLOOR + 160 * U, p1: 1.02 }); K.doorLight(c, FD, doorX, 230 * U, o.door || 0, '#CF9C4B', .35); }
      },
      fg: [[1.5, (c, R) => {
        const x1 = CX + (LONG ? 820 : 470) * U, x0 = CX - (LONG ? 880 : 560) * U, y = FLOOR + 300 * U;
        M(c, R, x1, y, 300 * U, b => { K.fence(c, x1 - 140 * U, x1 + 260 * U, y, 260 * U, { kind: 'picket', b, col: '#FFFDF5' }); K.bush(c, x1 + 40 * U, y + 10 * U, 300 * U, 150 * U, 9, { flowers: true, b, col: '#58A75E' }); });
        M(c, R, x0, y, 300 * U, b => K.bush(c, x0, y + 20 * U, 340 * U, 200 * U, 4, { flowers: '#CA768D', b, col: '#52A35A' }));
      }]],
    };
    return _h_exterior(ctx, cam, t, o, S);
  };

  // ===================================================================================
  // street = "Patch Lane": muted candy houses (arched doors, scalloped eaves), round stitched topiary trees, soft lilac-grey road
  //   with stitch lane marks, button-globe street lamps, a stitched PATCH LANE sign with the Patch star.
  //   A long street of procedural houses (SETKIT.house), lawns, sidewalks, road with markings,
  //   trees, street lamps (lit at evening/night), parked or moving cars, hydrant + mailbox foreground.
  //   o.traffic (true | speed px/s) moves cars, o.cars [{x, dir, col, seed, lane: 0|1}], o.houseSeed
  //   spots: center, left, right, curb, door (front door of the house nearest centre), lamp, car
  // _h_laneSign(c, x, y, h, b) stitched "PATCH LANE" street sign on a post with the gold Patch star
  function _h_laneSign(c, x, y, h, b) {
    rrect(c, x - 8 * U, y - h, 16 * U, h, 5 * U); fillStroke(c, K.bcol('#435B99', b), L2);
    const sw = 240 * U, sh = 74 * U, sy = y - h - 20 * U;
    panel(c, x - sw / 2, sy, sw, sh, K.bcol('#4EA29A', b), { r: 22 * U * (1 - b), lw: L2 });
    if (b <= .5) K.stitchRect(c, x - sw / 2, sy, sw, sh, 22 * U, K.THREAD, { in: 8 * U, dash: .7 });
    K.patchStar(c, x - sw / 2 + 4 * U, sy + 4 * U, 30 * U, { b });
    text(c, 'PATCH LANE', x + 14 * U, sy + sh / 2 + 2 * U, 30 * U, '#FFFFFF', INK, 5 * U, TITLE, 400);
  }
  SETS.street = (ctx, cam, t, o = {}) => {
    const hy = FLOOR - 340 * U, sc = LONG ? 1 : 1.25;
    // plane bands (v): 0 house line .. lawn .. far walk .26-.36, curb .36-.39, road .39-.86, curb .86-.89, near walk .89+
    const seedH = o.houseSeed ?? 3;
    const houses = []; { const r = rng(seedH * 9 + 1); let x = -1.5 * W; while (x < 2.6 * W) { const w = (480 + r() * 260) * U * sc, h = (r() < .5 ? 300 : 430) * U * sc; houses.push({ x: x + w / 2, w, h, seed: Math.floor(seedH * 100 + houses.length) }); x += w + (120 + r() * 140) * U; } }
    const near = houses.reduce((a, h) => Math.abs(h.x - CX) < Math.abs(a.x - CX) ? h : a, houses[0]);
    const cars = o.cars || [{ x: CX - 620 * U, dir: 1, seed: 2, lane: 0 }, { x: CX + 900 * U, dir: -1, seed: 5, lane: 1 }, { x: CX + 2100 * U, dir: 1, seed: 9, lane: 0 }, { x: CX - 1900 * U, dir: -1, seed: 4, lane: 1 }];
    const spots = { center: [CX, FLOOR], left: [CX - 300 * U, FLOOR], right: [CX + 300 * U, FLOOR], curb: [CX + 80 * U, FLOOR - 40 * U], door: [near.x, hy], lamp: [CX + 640 * U, FLOOR], car: [cars[0].x, FLOOR - 40 * U] };
    const S = {
      spots, horizon: hy,
      far: (c, R) => {
        const b = R.skyB;
        applyCam(c, cam, .22); K.hills(c, -2 * W, 3 * W, hy - 120 * U, 240 * U, b > .5 ? '#8ADB58' : '#8ED868', R.seed + 2, { b });
        applyCam(c, cam, .4); K.treeLine(c, -2 * W, 3 * W, hy - 160 * U, 190 * U, '#25855D', R.seed + 3, b);
        const V = K.view(cam, .55, 300 * U); applyCam(c, cam, .55);
        for (let i = -8; i < 12; i++) { const x = CX + i * 520 * U + 200 * U; if (!K.vis(V, x - 300 * U, x + 300 * U)) continue; K.house(c, x, hy - 60 * U, 360 * U, 230 * U, 77 + i, { b: R.bp(x, hy), far: true, lit: R.tod.night >= .4 ? .5 : 0 }); }
      },
      main: (c, R) => {
        const F = K.plane(cam, { y0: hy, p0: .72, y1: FLOOR, p1: 1, k0: .9, k1: 1 }), u0 = -2.2 * W, u1 = 3.2 * W, night = R.tod.night >= .4;
        // houses on their lawns
        _h_grass(c, F, R, u0, u1, -.6, .27, '#72CD52', { n: 60, stripes: false });
        const V = K.view(cam, .72, 400 * U); applyCam(c, cam, .72);
        for (const hs of houses) {
          if (!K.vis(V, hs.x - hs.w, hs.x + hs.w)) continue;
          M(c, R, hs.x, hy, hs.w, b => K.house(c, hs.x, hy, hs.w, hs.h, hs.seed, { b, lit: night ? .7 : 0, door: hs === near ? (o.door || 0) : 0 }));
          M(c, R, hs.x - hs.w * .62, hy + 10 * U, 160 * U, b => hs.seed % 2 ? K.tree(c, hs.x - hs.w * .62, hy + 14 * U, 110 * U, hs.seed, { b, t, kind: 'topiary', col: '#58AA68', pot: ['#C84F44', '#5390C5', '#C19428'][hs.seed % 3] }) : K.bush(c, hs.x - hs.w * .62, hy + 14 * U, 170 * U, 90 * U, hs.seed, { b, flowers: true, col: '#5AAD61' }));
        }
        // walkways from each door to the sidewalk
        SCREEN(c); c.beginPath(); for (const hs of houses) { const dx = hs.x; K.polyF(c, F, [[F.u(dx - 50 * U, 0), .02], [F.u(dx + 50 * U, 0), .02], [F.u(dx + 70 * U, .26), .26], [F.u(dx - 70 * U, .26), .26]]); } c.fillStyle = '#F2BC7E'; c.fill();
        // far sidewalk, curbs, road, near sidewalk
        const band = (v0, v1, col) => { SCREEN(c); c.beginPath(); K.quadF(c, F, u0, v0, u1, v1); c.fillStyle = col; c.fill(); };
        band(.26, .36, '#F2BC7E'); band(.36, .39, '#E0A775'); band(.39, .86, '#5D58A3'); band(.86, .9, '#E0A775'); band(.9, F.vmax, '#F2C488');
        if (F.vmax > 1.45) { _h_grass(c, F, R, u0, u1, 1.45, F.vmax + .2, '#72CD52', { n: 50, stripes: false, seed: 11 }); const a = F(u0, 1.45), b2 = F(u1, 1.45); seg(c, a[0], a[1], b2[0], b2[1], L3 * a[2], rgba(INK, .5)); }
        SCREEN(c); c.beginPath(); for (let x = Math.floor(u0 / (200 * U)) * 200 * U; x < u1; x += 200 * U) { for (const [va, vb] of [[.26, .36], [.9, Math.min(1.45, F.vmax)]]) { const a = F(x, va), b2 = F(x, vb); c.moveTo(a[0], a[1]); c.lineTo(b2[0], b2[1]); } } c.lineWidth = 2 * U * F(CX, 1)[2]; c.strokeStyle = rgba(INK, .18); c.stroke();
        for (const v of [.36, .39, .86, .9]) { const a = F(u0, v), b2 = F(u1, v); seg(c, a[0], a[1], b2[0], b2[1], L3 * a[2], rgba(INK, .55)); }
        // stitched lane marks: short rounded thread dashes down the middle + seams along the curbs
        c.beginPath(); for (let x = Math.floor(u0 / (130 * U)) * 130 * U; x < u1; x += 130 * U) K.quadF(c, F, x, .61, x + 70 * U, .64); c.fillStyle = '#FFF6E0'; c.fill();
        c.save(); c.setLineDash([10 * U, 9 * U]); c.lineCap = 'round'; c.lineWidth = 3 * U * F(CX, 1)[2]; c.strokeStyle = 'rgba(255,246,224,.75)'; c.beginPath(); for (const v of [.43, .82]) { const a = F(u0, v), b2 = F(u1, v); c.moveTo(a[0], a[1]); c.lineTo(b2[0], b2[1]); } c.stroke(); c.restore();
        if (R.k > 0) K.floorTiles(c, F, R, '#6D7A99', 130 * U, u0, u1);
        // trees on the far walk
        applyCam(c, cam, .8);
        for (let i = -8; i < 12; i++) { const x = CX + i * 620 * U - 260 * U; if (Math.abs(x - cam.x) > W * 2) continue; M(c, R, x, FLOOR - 250 * U, 300 * U, b => K.tree(c, x, FLOOR - 250 * U, i % 2 ? 260 * U : 300 * U, i + 20, { b, t, kind: i % 2 ? 'topiary' : 'round', col: i % 3 ? '#58AA68' : '#58AE51', trunk: '#A3652A', pot: ['#C84F44', '#5390C5', '#C19428'][((i % 3) + 3) % 3] })); }
        // cars on the road
        for (const [i, cr] of cars.entries()) {
          const lane = cr.lane ?? (i % 2), v = lane ? .78 : .56, sp = o.traffic ? (typeof o.traffic === 'number' ? o.traffic : 260 * U) * (cr.dir || 1) : 0;
          const span = 4.4 * W; let x = cr.x + sp * t; x = ((x - (-1.7 * W)) % span + span) % span - 1.7 * W;
          const p = F.p(v), y = F.y(v); applyCam(c, cam, p);
          M(c, R, x, y, 420 * U, b => K.car(c, x, y, 400 * U, cr.seed || i, { b, dir: cr.dir || 1, col: cr.col, spin: sp * t / (40 * U), lights: night }));
        }
        // lamps on the near walk
        applyCam(c, cam, 1);
        for (let i = -4; i < 6; i++) { const x = CX + 640 * U + i * 1300 * U; if (Math.abs(x - cam.x) > W * 2) continue; M(c, R, x, FLOOR - 40 * U, 300 * U, b => K.streetLamp(c, x, FLOOR - 40 * U, 620 * U, { lit: R.lit, b, col: '#435B99' })); }
        K.mess(c, F, R, { kind: 'street', v0: .9, v1: 1.3, u0: CX - W, u1: CX + W });
      },
      fg: [[1.45, (c, R) => {
        const x1 = CX + (LONG ? 760 : 440) * U, x0 = CX - (LONG ? 820 : 500) * U, y = FLOOR + 280 * U;
        M(c, R, x1, y, 200 * U, b => K.hydrant(c, x1, y, 170 * U, { b }));
        M(c, R, x0, y, 260 * U, b => { _h_laneSign(c, x0 + 150 * U, y, 330 * U, b); K.mailbox(c, x0 + 40 * U, y, 230 * U, { b, col: '#5390C5' }); K.bush(c, x0 - 90 * U, y + 20 * U, 300 * U, 170 * U, 12, { b, flowers: '#F0DA6C', col: '#52A35A' }); });
      }]],
    };
    return _h_exterior(ctx, cam, t, o, S);
  };

  // ===================================================================================
  // schoolExterior = "Patch Academy": cream-teal stitched wings with golden scalloped cornices, a round clock tower with a golden
  //   dome and the Patch star, arched double doors, ribbon name banner, round-top picket fence on button-capped pillars.
  //   (SETKIT.building wings + central tower),
  //   steps, double doors, forecourt path, lawns, hedges, iron fence with gates on brick pillars, sidewalk, road with
  //   a school bus and a car (foreground). o.gate 0..1 open, o.doors 0..1, o.bus (default true), o.car, o.clock, o.name
  //   spots: center, left, right, gate, steps, doors, bus, car
  SETS.schoolExterior = (ctx, cam, t, o = {}) => {
    const sy = FLOOR - 330 * U, g = LONG ? 1 : 1.3, fenceY = FLOOR - 70 * U, gateW = 230 * U, busX = CX + 1150 * U, carX = CX - 980 * U;
    const spots = { center: [CX, FLOOR], left: [CX - 300 * U, FLOOR], right: [CX + 300 * U, FLOOR], gate: [CX, fenceY + 20 * U], steps: [CX, sy + 40 * U], doors: [CX, sy - 30 * U * g], bus: [busX - 300 * U, FLOOR + 20 * U], car: [carX + 230 * U, FLOOR + 20 * U] };
    const S = {
      spots, horizon: sy, clouds: 4,
      far: (c, R) => {
        const b = R.skyB;
        applyCam(c, cam, .25); K.hills(c, -2 * W, 3 * W, sy - 140 * U, 200 * U, b > .5 ? '#8ADB58' : '#8ED868', R.seed + 5, { b });
        applyCam(c, cam, .42); K.treeLine(c, -2 * W, 3 * W, sy - 120 * U, 230 * U, '#25855D', R.seed + 6, b);
      },
      main: (c, R) => {
        const F = K.plane(cam, { y0: sy, p0: .72, y1: FLOOR, p1: 1, k0: .82, k1: 1 }), night = R.tod.night >= .4, u0 = -2.2 * W, u1 = 3.2 * W;
        // forecourt: lawn + central path
        _h_grass(c, F, R, u0, u1, -.4, .8, '#6FCC4E', { n: 80 });
        SCREEN(c); c.beginPath(); K.polyF(c, F, [[F.u(CX - 260 * U * g, 0), -.05], [F.u(CX + 260 * U * g, 0), -.05], [CX + gateW * 1.1, .8], [CX - gateW * 1.1, .8]]); c.fillStyle = '#F2BC7E'; c.fill();
        c.save(); c.setLineDash([10 * U, 9 * U]); c.lineCap = 'round'; c.lineWidth = 3 * U; c.strokeStyle = '#C06737'; c.beginPath(); for (const sd of [-1, 1]) { const a = F(F.u(CX + sd * 230 * U * g, 0), -.03), b2 = F(CX + sd * gateW, .8); c.moveTo(a[0], a[1]); c.lineTo(b2[0], b2[1]); } c.stroke(); c.restore();
        // the school building
        applyCam(c, cam, .72);
        const wingW = 1250 * U, wingH = 430 * U * g, pw = 640 * U * g, ph = 520 * U * g;
        M(c, R, CX - wingW / 2 - pw / 2 + 40 * U, sy, wingW, b => K.building(c, CX - wingW / 2 - pw / 2 + 40 * U, sy, wingW, wingH, 3, { b, floors: 2, winW: 110 * U * g, winH: 120 * U * g, lit: night ? .5 : 0 }));
        M(c, R, CX + wingW / 2 + pw / 2 - 40 * U, sy, wingW, b => K.building(c, CX + wingW / 2 + pw / 2 - 40 * U, sy, wingW, wingH, 4, { b, floors: 2, winW: 110 * U * g, winH: 120 * U * g, lit: night ? .5 : 0 }));
        M(c, R, CX, sy, pw, b => {
          const wall = '#4ECCBB', gold = '#D1A53F', cream = K.bcol('#FFF6E0', b);
          // round clock tower rising behind the centre block: cylinder + golden dome + the Patch star finial
          const tw = pw * .46, tTop = sy - ph - 150 * U * g, tBot = sy - ph + 120 * U * g;
          K.flag(c, CX + tw * .62, tTop - 10 * U * g, 200 * U * g, t, { b, col: '#5390C5', col2: gold });
          panel(c, CX - tw / 2, tTop, tw, tBot - tTop, K.bcol(wall, b), { r: 10 * U * (1 - b), lw: L2 });
          if (b <= .5) { c.beginPath(); c.moveTo(CX - tw / 2 + 12 * U, tTop + 20 * U); c.lineTo(CX - tw / 2 + 12 * U, tBot); c.moveTo(CX + tw / 2 - 12 * U, tTop + 20 * U); c.lineTo(CX + tw / 2 - 12 * U, tBot); K.stitch(c, K.THREAD, 2.4 * U, .8); }
          c.beginPath(); if (b > .5) { c.rect(CX - tw / 2 - 10 * U, tTop - 70 * U * g, tw + 20 * U, 70 * U * g); } else { c.moveTo(CX - tw / 2 - 16 * U, tTop + 4 * U); c.ellipse(CX, tTop + 4 * U, tw / 2 + 16 * U, tw * .52, 0, Math.PI, 0); c.closePath(); }
          { const gg = c.createLinearGradient(0, tTop - tw * .5, 0, tTop); gg.addColorStop(0, lighten(gold, .15)); gg.addColorStop(1, darken(gold, .08)); c.fillStyle = K.bcol(gold, b); if (b <= .5) c.fillStyle = gg; } c.fill(); c.lineWidth = L2; c.strokeStyle = INK; c.stroke();
          if (b <= .5) { c.beginPath(); for (const k of [-.5, 0, .5]) { c.moveTo(CX + k * tw * .5, tTop + 2 * U); c.quadraticCurveTo(CX + k * tw * .22, tTop - tw * .3, CX, tTop - tw * .5); } K.stitch(c, rgba('#FFF6E0', .9), 2.4 * U, .8); }
          K.scallop(c, CX - tw / 2 - 16 * U, CX + tw / 2 + 16 * U, tTop + 4 * U, 15 * U, gold, { b, local: true, stitch: K.THREAD });
          K.patchStar(c, CX, tTop - tw * .52 - 34 * U * g, 40 * U * g, { b });
          K.clock(c, CX, tTop + (tBot - tTop) * .46, Math.min(tw * .36, 70 * U * g), o.clock ?? _h_hours(o), { b, rim: gold });
          // centre block
          K.building(c, CX, sy, pw, ph - 80 * U * g, 7, { b, col: wall, floors: 2, winW: 100 * U * g, winH: 120 * U * g, lit: night ? .6 : 0, skip: (i, f, n) => i === Math.floor(n / 2) || (f === 0 && n > 3 && Math.abs(i - (n - 1) / 2) < 1.2) });
          // ribbon name banner
          const by = sy - ph + 128 * U * g, bw = pw * .82, bh = 54 * U * g;
          for (const sd of [-1, 1]) { pathPts(c, [[CX + sd * bw / 2, by + 8 * U], [CX + sd * (bw / 2 + 46 * U), by + 14 * U], [CX + sd * (bw / 2 + 28 * U), by + bh / 2 + 8 * U], [CX + sd * (bw / 2 + 46 * U), by + bh + 4 * U], [CX + sd * bw / 2, by + bh]]); fillStroke(c, K.bcol(darken('#C84F44', .08), b), L3); }
          panel(c, CX - bw / 2, by, bw, bh, K.bcol('#C84F44', b), { r: 10 * U * (1 - b), lw: L2 });
          if (b <= .5) K.stitchRect(c, CX - bw / 2, by, bw, bh, 10 * U, K.THREAD, { in: 7 * U, dash: .7 });
          text(c, o.name || 'PATCH ACADEMY', CX, by + bh / 2 + 2 * U, 30 * U * g, '#FFFFFF', INK, 5 * U, TITLE, 400);
          if (LONG) K.patchStar(c, CX - bw / 2 + 6 * U, by + 6 * U, 30 * U, { b });   // the tower finial is above a 16:9 frame
          // arched doorway + double doors + steps
          const dw = 190 * U * g, dh = 230 * U * g, op = clamp(o.doors || 0), dT = sy - 50 * U - dh;
          K.archPanel(c, CX - dw / 2 - 22 * U, dT - 22 * U, dw + 44 * U, dh + 22 * U, cream, { b, lw: L2, stitch: b <= .5 ? '#C06737' : null, in: 9 * U });
          K.archPath(c, CX - dw / 2, dT, dw, dh, b); c.fillStyle = op > 0 ? '#CAAC66' : '#422955'; c.fill(); c.lineWidth = L2; c.strokeStyle = INK; c.stroke();
          c.save(); K.archPath(c, CX - dw / 2, dT, dw, dh, b); c.clip();
          for (const sd of [-1, 1]) { const lw2 = dw / 2 * Math.cos(op * 1.3); pathPts(c, [[CX + sd * dw / 2, dT - 10 * U], [CX + sd * (dw / 2 - lw2), dT - 10 * U - 8 * U * op], [CX + sd * (dw / 2 - lw2), sy - 50 * U + 4 * U * op], [CX + sd * dw / 2, sy - 50 * U]]); fillStroke(c, K.bcol('#4EA29A', b), L2); if (lw2 > 30 * U) K.button(c, CX + sd * (dw / 2 - lw2 + 18 * U), dT + dh * .6, 10 * U, gold, { b, lw: 1.8 * U }); }
          c.restore();
          K.archPath(c, CX - dw / 2, dT, dw, dh, b); c.lineWidth = L2; c.strokeStyle = INK; c.stroke();
          K.cube(c, CX - dw, sy - 16 * U, dw * 2, 20 * U, 14 * U, '#F2BC7E', { b }); K.cube(c, CX - dw * .85, sy - 34 * U, dw * 1.7, 20 * U, 12 * U, '#FBF0DF', { b });
        });
        // hedges + trees on the forecourt lawns
        applyCam(c, cam, .78);
        for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) { const x = CX + sd * (420 * U * g + i * 330 * U); M(c, R, x, sy + 50 * U, 300 * U, b => (i % 2 ? K.tree(c, x, sy + 60 * U, 120 * U, i * 3 + (sd > 0 ? 1 : 0), { b, t, kind: 'topiary', col: '#58AA68', pot: '#C06737' }) : K.bush(c, x, sy + 60 * U, 280 * U, 110 * U, i * 3 + (sd > 0 ? 1 : 0), { b, flowers: true, col: '#5AAD61' }))); }
        applyCam(c, cam, .86);
        for (const x of [CX - 1100 * U, CX + 1050 * U, CX - 2300 * U, CX + 2300 * U]) M(c, R, x, FLOOR - 160 * U, 420 * U, b => K.tree(c, x, FLOOR - 160 * U, 420 * U, Math.round(x), { b, t, col: '#58AA68', trunk: '#A3652A' }));
        // fence + gates on brick pillars
        applyCam(c, cam, .93);
        const op = clamp(o.gate ?? 1), V = K.view(cam, .93, 100 * U);
        const pil = (x) => M(c, R, x, fenceY, 120 * U, b => { panel(c, x - 50 * U, fenceY - 360 * U, 100 * U, 360 * U, K.bcol('#FFF6E0', b), { r: 10 * U * (1 - b), lw: L2 }); if (b <= .5) K.stitchRect(c, x - 50 * U, fenceY - 360 * U, 100 * U, 360 * U, 10 * U, '#C06737', { in: 9 * U, dash: .7 }); panel(c, x - 62 * U, fenceY - 380 * U, 124 * U, 30 * U, K.bcol('#C69B34', b), { r: 10 * U, lw: L2 }); if (R.lit) { K.glow(c, x, fenceY - 410 * U, 160 * U, '#CFAE51', .5); K.yarnBall(c, x, fenceY - 412 * U, 32 * U, '#C69B34', { b, lit: true }); } else K.button(c, x, fenceY - 412 * U, 32 * U, '#5390C5', { b, thread: '#FFF6E0' }); });
        const gx0 = CX - gateW - 60 * U, gx1 = CX + gateW + 60 * U;
        M(c, R, CX - 900 * U, fenceY, 900 * U, b => { K.fence(c, Math.max(V.x0, -3 * W), gx0, fenceY, 230 * U, { kind: 'picket', col: '#FFF3D6', b }); K.fence(c, gx1, Math.min(V.x1, 4 * W), fenceY, 230 * U, { kind: 'picket', col: '#FFF3D6', b }); });
        // gate leaves swing open toward the camera
        for (const sd of [-1, 1]) M(c, R, CX + sd * gateW / 2, fenceY, gateW, b => {
          const hx = CX + sd * (gateW + 10 * U), a = op * 1.35, ex = hx - sd * gateW * Math.cos(a), dh = 30 * U * Math.sin(a);
          const col = K.bcol('#4EA29A', b); c.beginPath();
          for (let k = 0; k <= 7; k++) { const x = lerp(hx, ex, k / 7), yb = fenceY + dh * k / 7, yt = fenceY - 280 * U - dh * k / 7 * .6; c.moveTo(x, yb); c.lineTo(x, yt); }
          c.lineWidth = 12 * U; c.strokeStyle = INK; c.stroke(); c.lineWidth = 6 * U; c.strokeStyle = col; c.stroke();
          for (const yy of [40, 230]) seg(c, hx, fenceY - yy * U, ex, fenceY - yy * U + dh * (yy / 280), 10 * U, col);
        });
        pil(gx0); pil(gx1); pil(CX - 1350 * U); pil(CX + 1350 * U);
        // sidewalk + road (road is near the bottom; vehicles on it are foreground)
        const F2 = K.plane(cam, { y0: fenceY, p0: .93, y1: FLOOR + 300 * U, p1: 1.12, k0: .95, k1: 1 });
        SCREEN(c); c.beginPath(); K.quadF(c, F2, u0, 0, u1, .42); c.fillStyle = '#F2C488'; c.fill();
        c.beginPath(); K.quadF(c, F2, u0, .42, u1, .47); c.fillStyle = '#E0A775'; c.fill();
        c.beginPath(); K.quadF(c, F2, u0, .47, u1, F2.vmax); c.fillStyle = '#5D58A3'; c.fill();
        c.beginPath(); for (let x = Math.floor(u0 / (200 * U)) * 200 * U; x < u1; x += 200 * U) { const a = F2(x, 0), b2 = F2(x, .42); c.moveTo(a[0], a[1]); c.lineTo(b2[0], b2[1]); } c.lineWidth = 2 * U * F2(CX, .3)[2]; c.strokeStyle = rgba(INK, .18); c.stroke();
        c.beginPath(); for (let x = Math.floor(u0 / (130 * U)) * 130 * U; x < u1; x += 130 * U) K.quadF(c, F2, x, .9, x + 70 * U, .95); c.fillStyle = '#FFF6E0'; c.fill();
        for (const v of [.42, .47]) { const a = F2(u0, v), b2 = F2(u1, v); seg(c, a[0], a[1], b2[0], b2[1], L3 * a[2], rgba(INK, .55)); }
        if (R.k > 0) K.floorTiles(c, F2, R, '#B9BEC9', 130 * U, u0, u1);
        K.mess(c, F2, R, { kind: 'papers', v0: .05, v1: .42, u0: CX - W, u1: CX + W });
      },
      fg: [[1.12, (c, R) => {
        const yb = FLOOR + 250 * U;
        if (o.bus !== false) M(c, R, busX, yb, 900 * U, b => K.bus(c, busX, yb, 1000 * U, { b, dir: -1, faces: 5, lights: R.tod.night >= .4 }));
        if (o.car !== false) M(c, R, carX, yb, 420 * U, b => K.car(c, carX, yb, 440 * U, 1, { b, dir: 1, col: '#4EA29A', faces: o.carFaces ?? 2, lights: R.tod.night >= .4 }));
      }], [1.55, (c, R) => { const x = CX - (LONG ? 900 : 560) * U; M(c, R, x, FLOOR + 330 * U, 300 * U, b => K.bush(c, x, FLOOR + 330 * U, 380 * U, 220 * U, 21, { b, flowers: true, col: '#52A35A' })); }]],
    };
    return _h_exterior(ctx, cam, t, o, S);
  };

  // ===================================================================================
  // classroom (Patch Academy): cream-teal quilted walls, plum arch-panel wainscot, honey herringbone floor, slate board in a stitched
  //   frame with button corners, alphabet ribbon bunting, yarn-ball pendants, button clock, felt notice board, teacher desk with
  //   the Patch star, teal awnings with scallops. Chalkboard (o.boardKind 'chalk'|'white'|'smart', o.board text or fn(ctx, x, y, w, h, t)), alphabet banner,
  //   teacher desk, a row of student desks either side, a foreground desk row (blurred), windows with awnings, posters,
  //   clock, cubbies, door. o.door 0..1, o.bunting (celebration flags), o.clock, o.lamp
  //   spots: board (teacher at the board), teacher (behind the desk: over('teacherDesk')), center, left, right, door,
  //          desk (a student seat: over('desks')), desks [[x, y] ...] (all seats), window
  SETS.classroom = (ctx, cam, t, o = {}) => {
    const WB = _h_WB(), wallH = WB - _h_CEIL;
    const bw = LONG ? 900 * U : 760 * U, bh = Math.min(LONG ? 320 * U : 460 * U, wallH * .5), bx = CX - 160 * U - bw / 2, bTop = WB - (LONG ? 280 : 300) * U - bh;
    const banY = LONG ? 8 * U : Math.max(_h_CEIL + 26 * U, bTop - 240 * U), tdX = CX + 330 * U, tdY = WB + 110 * U;
    const winX = CX + 720 * U, winW = 360 * U, winB = WB - 300 * U, winT = Math.max(banY + 150 * U, winB - (LONG ? 380 : 520) * U);
    const doorX = CX - 1180 * U, deskXs = [CX - 1720 * U, CX - 1250 * U, CX + 1250 * U, CX + 1720 * U, CX - 780 * U * (LONG ? 1.05 : 1.25), CX + 860 * U * (LONG ? 1.05 : 1.25)];
    const deskY = FLOOR + 30 * U, stick = ['bolt', 'heart', 'star', 'smile'];
    const seats = deskXs.map(x => [x, deskY - 34 * U]);
    const spots = { board: [bx + bw * .2, WB + 70 * U], teacher: [tdX, tdY - 30 * U], center: [CX, FLOOR], left: [CX - 300 * U, FLOOR], right: [CX + 300 * U, FLOOR], door: [doorX, WB + 16 * U], desk: seats[5], desks: seats, window: [winX, FLOOR] };
    const drawDesks = (c, R, part) => deskXs.forEach((x, i) => { if (Math.abs(x - cam.x) < W * 1.6) M(c, R, x, deskY, 300 * U, b => K.studentDesk(c, x, deskY, 300 * U, { b, part, sticker: stick[i % 4], col: i % 2 ? '#5390C5' : '#4EA29A', chair: ['#C19428', '#C84F44', '#9267AD'][i % 3] })); });
    const drawTD = (c, R) => M(c, R, tdX, tdY, 380 * U, b => K.teacherDesk(c, tdX, tdY, 380 * U, 190 * U, { b, col: '#B67A30' }));
    const S = {
      spots, messKind: 'papers',
      wall: { col: '#F5D671', pattern: 'dots', pcol: '#FACB4B', psize: 70 * U, wain: { h: 260 * U, col: '#159599', panels: true, rail: '#FFFBF2' }, skirt: { h: 30 * U, col: '#774BBD' }, crown: { col: '#FFFBF2' }, scallop: '#FA7655', scallopDots: '#FFFBF2', ceil: '#F2C444', blockCol: '#5CDBCC', blockCol2: '#A481F0' },
      floor: { kind: 'herringbone', col: '#D9884A', col2: '#BA6330', blockCol: '#F0DA6C' },
      back: (c, R, V) => {
        M(c, R, CX, banY + 40 * U, 600 * U, b => K.alphabet(c, V.x0, V.x1, banY, 74 * U, { b, start: 10 }));
        M(c, R, bx + bw / 2, bTop + bh / 2, bw, b => K.board(c, bx, bTop, bw, bh, t, { b, kind: o.boardKind || 'chalk', text: o.board }));
        applyCam(c, cam, PW);
        const clx = bx + bw + 150 * U, cly = bTop + 90 * U; M(c, R, clx, cly, 120 * U, b => K.clock(c, clx, cly, 62 * U, o.clock ?? _h_hours(o), { b, rim: '#5390C5' }));
        for (const [wx, i] of [[winX, 0], [winX + 560 * U, 1], [CX - 1700 * U, 2]]) if (K.vis(V, wx - 300 * U, wx + 300 * U)) { M(c, R, wx, winB, winW, b => K.window(c, cam, t, R, wx - winW / 2, winT, winW, winB - winT, { b, view: 'trees', panes: [2, 3], awning: true, seed: R.seed + i, p: PW })); applyCam(c, cam, PW); }
        M(c, R, bx - 200 * U, bTop + 120 * U, 200 * U, b => K.poster(c, bx - 300 * U, bTop + 10 * U, 190 * U, 250 * U, { kind: 'read', b, tilt: K.tiltOf(R, 0) - .02 }));
        if (K.vis(V, bx - 700 * U, bx - 400 * U)) M(c, R, bx - 560 * U, bTop + 120 * U, 300 * U, b => K.corkboard(c, bx - 720 * U, bTop, 320 * U, 240 * U, 4, { b, title: 'STAR WORK', felt: '#F7D6E0' }));
        if (K.vis(V, bx + bw - 50 * U, bx + bw + 300 * U) && !LONG) M(c, R, clx, cly + 260 * U, 200 * U, b => K.poster(c, clx - 90 * U, cly + 120 * U, 180 * U, 230 * U, { kind: 'science', b, tilt: K.tiltOf(R, 1) }));
        if (K.vis(V, doorX - 200 * U, doorX + 200 * U)) M(c, R, doorX, WB, 300 * U, b => K.door(c, doorX, WB, 250 * U, 560 * U, { b, open: o.door || 0, col: '#C19428', window: true, beyond: '#E8E2D5', light: null, sign: '3B' }));
        // cubbies under the windows
        for (const cx0 of [winX - 260 * U, CX - 1950 * U]) if (K.vis(V, cx0, cx0 + 520 * U)) M(c, R, cx0 + 260 * U, WB, 520 * U, b => { K.cube(c, cx0, WB + 20 * U, 520 * U, 230 * U, 30 * U, '#FFF6E0', { b }); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const qx = cx0 + 16 * U + i * 124 * U, qy = WB + 20 * U - 218 * U + j * 104 * U; c.fillStyle = '#B7A17F'; c.fillRect(qx, qy, 112 * U, 92 * U); c.strokeStyle = INK; c.lineWidth = L3; c.strokeRect(qx, qy, 112 * U, 92 * U); const bc = K.bcol(['#C84F44', '#5390C5', '#C19428', '#7EBB97', '#9267AD'][(i + j * 2) % 5], b); rrect(c, qx + 14 * U, qy + 20 * U, 84 * U, 72 * U, 18 * U); fillStroke(c, bc, L3); if (b <= .5) { K.stitchRect(c, qx + 14 * U, qy + 20 * U, 84 * U, 72 * U, 18 * U, K.THREAD, { in: 7 * U, lw: 1.8 * U, dash: .5 }); K.button(c, qx + 56 * U, qy + 50 * U, 9 * U, '#FFF6E0', { lw: 1.6 * U }); } } });
        if (o.bunting) { for (let k = -1; k <= 1; k++) { const ax = CX + k * 900 * U - 450 * U, y0 = banY + 110 * U; M(c, R, ax + 450 * U, y0, 900 * U, b => K.bunting(c, ax, y0, ax + 900 * U, y0, 80 * U, { b, n: 9, h: 60 * U, cols: ['#C84F44', '#C19428', '#5390C5', '#7EBB97', '#9267AD'] })); } }
      },
      floorFx: (c, F, R) => { for (const wx of [winX, winX + 560 * U]) K.windowLight(c, F, R, cam, wx - winW / 2 + 20 * U, winW - 40 * U, winT + 20 * U, winB - 20 * U, { panes: 2, va: .35 }); },
      main: (c, R) => {
        // globe + bookshelf beside the teacher desk
        M(c, R, tdX + 380 * U, WB + 60 * U, 200 * U, b => { K.bookcase(c, tdX + 290 * U, WB + 70 * U, 200 * U, 300 * U, 7, { b, rows: 2, top: false, col: '#B67A30' }); K.shelf(c, tdX + 300 * U, WB - 250 * U, 180 * U, 3, { b, items: ['globe'], t, col: '#B67A30' }); });
        drawTD(c, R);
        drawDesks(c, R, 'all');
      },
      over: { teacherDesk: drawTD, desks: (c, R) => drawDesks(c, R, 'desk') },
      fg: [[1.1, (c, R) => {
        const ly = LONG ? bTop - 20 * U : banY - 50 * U;
        for (const lx of [CX - 480 * U, CX + 420 * U, CX - 1400 * U, CX + 1300 * U]) if (Math.abs(lx - cam.x) < W * 1.5) M(c, R, lx, ly, 170 * U, b => K.lamp(c, lx, ly, { kind: 'pendant', top: _h_CEIL - 1200 * U, lit: R.lit, b, t, col: ['#C84F44', '#5390C5', '#C19428', '#9267AD'][Math.abs(Math.round(lx / (300 * U))) % 4], coneH: 500 * U }));
      }], [1.38, (c, R) => {
        const y = FLOOR + (LONG ? 230 : 360) * U, xs = LONG ? [-560, 560, -1300, 1300] : [-430, 430, -1100, 1100];
        for (const [i, dx] of xs.entries()) M(c, R, CX + dx * U, y, 380 * U, b => K.studentDesk(c, CX + dx * U, y, 380 * U, { b, back: true, chair: ['#C84F44', '#9267AD', '#C19428', '#7EBB97'][i] }));
      }]],
    };
    return _h_interior(ctx, cam, t, o, S);
  };

  // ===================================================================================
  // hallway (Patch Academy): soft lilac walls with stitched panels, pastel lockers with stitched doors + button handles, a scalloped
  //   ribbon trim band (replaces chevrons) with bunting, patchwork-square floor, arched classroom doors, the Patch star over room 3B.
  //   School corridor, side-on: banks of lockers (procedural colours/numbers; o.locker {index: 0..1} opens
  //   lockers), classroom doors with number signs, chevron trim, posters + bulletin board, trophy case, water fountain,
  //   ceiling light panels in perspective, glossy checker floor with light reflections, windows between banks.
  //   o.door 0..1 (nearest classroom door), o.lockerCols [..], o.lamp
  //   spots: center, left, right, locker (in front of locker 5), door, fountain, window
  SETS.hallway = (ctx, cam, t, o = {}) => {
    const WB = _h_WB(), ceilY = Math.max(_h_CEIL, WB - 1080 * U), lockH = (LONG ? 420 : 560) * U, doorH = LONG ? 480 * U : 560 * U;
    const banks = [[CX - 2700 * U, CX - 2050 * U], [CX - 1100 * U, CX + 180 * U], [CX + 1350 * U, CX + 2050 * U], [CX + 2550 * U, CX + 3200 * U]];
    const doors = [CX + 410 * U, CX - 1375 * U, CX + 2300 * U], hwX = CX + 1000 * U, hwW = 380 * U, hwT = WB - 800 * U, hwB = WB - 260 * U, fx = CX + 720 * U;
    const lockW = 96 * U, lockN = Math.floor((banks[1][1] - banks[1][0]) / lockW);
    const centres = []; for (let i = 0; i < lockN; i++) centres.push(banks[1][0] + (i + .5) * lockW);
    const li = Math.min(lockN - 1, Math.max(0, Math.round((CX - 200 * U - banks[1][0]) / lockW)));
    const spots = { center: [CX, FLOOR], left: [CX - 300 * U, FLOOR], right: [CX + 300 * U, FLOOR], locker: [centres[li] + 60 * U, WB + 120 * U], lockers: centres, door: [doors[0], WB + 16 * U], fountain: [fx, FLOOR], window: [hwX, FLOOR] };
    const S = {
      spots, messKind: 'papers',
      wall: { col: LOOK.c('hallway.wall', '#58B9D1'), top: ceilY, pattern: 'dots', pcol: LOOK.c('hallway.wallDots', '#5ACAE0'), psize: 70 * U, skirt: { h: 34 * U, col: '#6444BD' }, crown: { col: '#FFFBF2', h: 26 * U }, scallop: '#FF7354', ceil: '#87D1E0', blockCol: '#A481F0', blockCol2: '#FFF8EE' },
      floor: { kind: 'patch', col: '#DBBD69', cols: LOOK.on() ? ['#8462D0', '#7A78D6', '#8462D0', '#7F72D3'] : ['#8460D6', '#6F7FDB', '#8460D6', '#7A6FD8'], size: 130 * U, dv: .4, blockCol: '#8460D6', line: LOOK.on() ? 'rgba(40,30,80,.16)' : undefined },
      back: (c, R, V) => {
        // ceiling plane with light panels
        const FC = K.plane(cam, { y0: ceilY, p0: PW, y1: ceilY - 520 * U, p1: 1.05, k0: .8, k1: 1 });
        SCREEN(c); c.beginPath(); K.quadF(c, FC, -2 * W, 0, 3 * W, 4); { const a = FC(CX, 0), b2 = FC(CX, 2), g = c.createLinearGradient(0, a[1], 0, b2[1]); g.addColorStop(0, '#69C0D1'); g.addColorStop(1, '#87D1E0'); c.fillStyle = g; } c.fill();
        c.beginPath(); for (let u = Math.floor((-2 * W) / (260 * U)) * 260 * U; u < 3 * W; u += 260 * U) { const a = FC(u, 0), b2 = FC(u, 4); if (Math.max(a[0], b2[0]) < -50 || Math.min(a[0], b2[0]) > W + 50) continue; c.moveTo(a[0], a[1]); c.lineTo(b2[0], b2[1]); } for (let v = .45; v < 4; v += .45) { const a = FC(-2 * W, v), b2 = FC(3 * W, v); c.moveTo(a[0], a[1]); c.lineTo(b2[0], b2[1]); } c.lineWidth = 1.5 * U; c.strokeStyle = rgba(INK, .12); c.stroke();
        for (let i = -6; i < 9; i++) { const u = CX + i * 520 * U + 130 * U; if (Math.abs(u - cam.x) > W * 2) continue; c.beginPath(); K.quadF(c, FC, u - 130 * U, .45, u + 130 * U, .9); const m = FC(u, .67); K.glow(c, m[0], m[1], 300 * U * m[2], '#FFFFFF', .7, 'source-over'); c.fillStyle = '#FBFDFF'; c.fill(); c.lineWidth = L3; c.strokeStyle = rgba(INK, .45); c.stroke(); c.beginPath(); K.quadF(c, FC, u - 2 * U, .45, u + 2 * U, .9); K.quadF(c, FC, u - 130 * U, .67, u + 130 * U, .68); c.fillStyle = rgba('#849AB6', .8); c.fill(); }
        applyCam(c, cam, PW);
        // chevron trim band
        const ty = WB - lockH - (LONG ? 70 : 150) * U, tb = R.bp(CX, ty);
        // ribbon trim band: a stitched mustard ribbon with a coral scallop hanging below
        K.scallop(c, V.x0, V.x1, ty + 34 * U, 16 * U, '#FF7354', { b: tb, dots: '#FFFBF2' });
        c.fillStyle = K.bcol('#FFB82E', tb); c.fillRect(V.x0, ty, V.x1 - V.x0, 34 * U);
        c.beginPath(); c.moveTo(V.x0, ty + 17 * U); c.lineTo(V.x1, ty + 17 * U); K.stitch(c, K.THREAD, 2.6 * U, .8);
        seg(c, V.x0, ty, V.x1, ty, L3); seg(c, V.x0, ty + 34 * U, V.x1, ty + 34 * U, L3);
        // locker banks
        banks.forEach(([a, b2], k) => { if (!K.vis(V, a, b2)) return; M(c, R, (a + b2) / 2, WB, b2 - a, b => K.lockers(c, a, b2, WB, lockH, { b, w: lockW, seed: k, cols: o.lockerCols || (k % 2 ? ['#2EB2AE', '#5ACCB1'] : ['#EB7450', '#F0DE6C']), open: k === 1 ? (o.locker || {}) : null, num0: 100 + k * 20, t })); });
        // doors with signs + exit sign
        doors.forEach((dx, i) => { if (!K.vis(V, dx - 250 * U, dx + 250 * U)) return; M(c, R, dx, WB, 300 * U, b => { K.door(c, dx, WB, 250 * U, doorH, { b, open: i === 0 ? (o.door || 0) : 0, col: ['#C19428', '#4EA29A', '#C84F44'][i], window: true, beyond: '#F2EAD6', winCol: R.tod.night >= .4 ? '#CFAD58' : '#79B1CA' }); panel(c, dx - 66 * U, WB - doorH - 100 * U, 132 * U, 46 * U, K.bcol('#FFFBF2', b), { r: 16 * U, lw: L3 }); if (b <= .5) K.stitchRect(c, dx - 66 * U, WB - doorH - 100 * U, 132 * U, 46 * U, 16 * U, '#9267AD', { in: 5 * U, lw: 1.8 * U, dash: .5 }); text(c, ['ROOM 3B', 'ART', 'MUSIC'][i], dx, WB - doorH - 77 * U, 22 * U, INK, INK, 0, TITLE, 400); if (i === 0) K.patchStar(c, dx - 92 * U, WB - doorH - 80 * U, 30 * U, { b }); }); });
        if (K.vis(V, doors[0] - 200 * U, doors[0] + 200 * U)) { const ex = doors[0] + (LONG ? 200 : 0) * U, ey = LONG ? WB - doorH - 90 * U : ty - 120 * U; panel(c, ex - 70 * U, ey, 140 * U, 56 * U, '#4C997F', { r: 14 * U, lw: L3 }); text(c, 'EXIT', ex, ey + 29 * U, 30 * U, '#FFFFFF', INK, 0, TITLE, 400); if (R.lit) K.glow(c, ex, ey + 28 * U, 140 * U, '#5BCF88', .45); }
        // between banks: bulletin board + window + fountain + trophy case
        if (K.vis(V, CX - 600 * U, CX - 100 * U)) M(c, R, CX - 350 * U, ty - 200 * U, 420 * U, b => K.corkboard(c, CX - 560 * U, ty - (LONG ? 170 : 280) * U, 420 * U, LONG ? 150 * U : 230 * U, 9, { b, title: 'NEWS', felt: '#D6ECF7' }));
        if (K.vis(V, hwX - 300 * U, hwX + 300 * U)) { M(c, R, hwX, hwB, hwW, b => K.window(c, cam, t, R, hwX - hwW / 2, Math.max(hwT, ty + 80 * U), hwW, hwB - Math.max(hwT, ty + 80 * U), { b, view: 'trees', panes: [2, 2], seed: R.seed + 6 })); applyCam(c, cam, PW); }
        const tc = CX - 1800 * U;
        if (K.vis(V, tc - 200 * U, tc + 200 * U)) M(c, R, tc, WB, 300 * U, b => { panel(c, tc - 150 * U, WB - 520 * U, 300 * U, 500 * U, K.bcol('#B67A30', b), { r: 14 * U * (1 - b), lw: L2 }); c.fillStyle = 'rgba(200,232,248,.85)'; c.fillRect(tc - 130 * U, WB - 500 * U, 260 * U, 300 * U); for (let k = 0; k < 3; k++) { const tx = tc - 80 * U + k * 80 * U; K.shelf(c, tx - 40 * U, WB - 220 * U - 18 * U, 80 * U, k, { b, items: ['trophy'] }); } c.strokeStyle = INK; c.lineWidth = L3; c.strokeRect(tc - 130 * U, WB - 500 * U, 260 * U, 300 * U); });
        // posters on the lockers' upper wall
        for (const [px, kind, i] of [[CX - 820 * U, 'kind', 0], [CX + 20 * U, 'read', 1], [CX + 1700 * U, 'star', 2], [CX - 2400 * U, 'science', 3]]) if (K.vis(V, px - 150 * U, px + 150 * U)) M(c, R, px, ty - 120 * U, 180 * U, b => K.poster(c, px - (LONG ? 60 : 80) * U, ty - (LONG ? 160 : 260) * U, LONG ? 120 * U : 160 * U, LONG ? 140 * U : 220 * U, { kind, b, tilt: K.tiltOf(R, i) + (i - 1.5) * .02, title: i === 2 ? 'GO TEAM!' : undefined }));
      },
      floorFx: (c, F, R) => {
        K.windowLight(c, F, R, cam, hwX - hwW / 2 + 20 * U, hwW - 40 * U, Math.max(hwT, WB - lockH - (LONG ? 70 : 150) * U + 80 * U) + 20 * U, hwB - 20 * U, { va: .2 });
        // glossy reflections of the ceiling lights + lockers
        SCREEN(c); c.save(); c.globalCompositeOperation = 'screen';
        for (let i = -6; i < 9; i++) { const u = CX + i * 520 * U + 130 * U; if (Math.abs(u - cam.x) > W * 2) continue; c.beginPath(); K.quadF(c, F, u - 110 * U, .35, u + 110 * U, 1.1); const a = F(u, .35), b2 = F(u, 1.1), g = c.createLinearGradient(0, a[1], 0, b2[1]); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fill(); }
        c.restore();
        SCREEN(c); c.beginPath(); K.quadF(c, F, -2 * W, 0, 3 * W, .18); const a = F(CX, 0), b2 = F(CX, .18), g = c.createLinearGradient(0, a[1], 0, b2[1]); g.addColorStop(0, 'rgba(156,132,196,.18)'); g.addColorStop(1, 'rgba(156,132,196,0)'); c.fillStyle = g; c.fill();
      },
      main: (c, R) => {
        // water fountain
        if (Math.abs(fx - cam.x) < W * 2) M(c, R, fx, WB + 30 * U, 200 * U, b => { panel(c, fx - 70 * U, WB - 230 * U, 140 * U, 80 * U, K.bcol('#99A7BA', b), { r: 14 * U * (1 - b), lw: L2 }); rrect(c, fx - 40 * U, WB - 150 * U, 80 * U, 170 * U, 6 * U); fillStroke(c, K.bcol('#8493AB', b), L2); seg(c, fx, WB - 230 * U, fx + 10 * U, WB - 250 * U, 6 * U); });
        // trash can + bench
        M(c, R, CX - 1600 * U, WB + 60 * U, 120 * U, b => { rrect(c, CX - 1650 * U, WB - 90 * U, 100 * U, 150 * U, 10 * U * (1 - b)); fillStroke(c, K.bcol('#4EA29A', b), L2); rrect(c, CX - 1660 * U, WB - 100 * U, 120 * U, 22 * U, 6 * U); fillStroke(c, K.bcol('#439890', b), L2); });
      },
      fg: [[1.45, (c, R) => {
        const x = CX - (LONG ? 900 : 700) * U, y = FLOOR + 330 * U, ht = 3200 * U;
        M(c, R, x, y, 300 * U, b => { panel(c, x - 120 * U, y - ht, 240 * U, ht, K.bcol('#B29CE6', b), { r: 0, lw: L2 }); c.fillStyle = K.bcol('#C19428', b); c.fillRect(x - 118 * U, y - 600 * U - 190 * U, 236 * U, 30 * U); panel(c, x - 120 * U, y - 60 * U, 240 * U, 60 * U, K.bcol('#704DAA', b), { r: 0, lw: L2 }); rrect(c, x + 30 * U, y - 470 * U, 70 * U, 150 * U, 18 * U); fillStroke(c, K.bcol('#C54538', b), L2); seg(c, x + 65 * U, y - 470 * U, x + 65 * U, y - 500 * U, 8 * U); });
        const x2 = CX + (LONG ? 860 : 560) * U;
        M(c, R, x2, y, 300 * U, b => { rrect(c, x2 - 110 * U, y - 260 * U, 220 * U, 260 * U, 20 * U * (1 - b)); fillStroke(c, K.bcol('#25855D', b), L2); rrect(c, x2 - 124 * U, y - 280 * U, 248 * U, 34 * U, 10 * U); fillStroke(c, K.bcol('#58AA68', b), L2); if (b <= .5) K.stitchRect(c, x2 - 110 * U, y - 260 * U, 220 * U, 260 * U, 20 * U, K.THREAD, { in: 10 * U, dash: .7 }); c.save(); c.translate(x2, y - 140 * U); for (let k = 0; k < 3; k++) { c.rotate(TAU / 3); c.beginPath(); c.moveTo(-26 * U, -14 * U); c.lineTo(6 * U, -34 * U); c.lineWidth = 9 * U; c.lineCap = 'round'; c.strokeStyle = '#FFFFFF'; c.stroke(); pathPts(c, [[6 * U, -46 * U], [20 * U, -30 * U], [0, -24 * U]]); c.fillStyle = '#FFFFFF'; c.fill(); } c.restore(); });
      }]],
    };
    return _h_interior(ctx, cam, t, o, S);
  };
})();
