// =====================================================================================
//  sets_vault.js · V13: SETS.eggVault, Pip's secret egg vault (a closet treasure room in the Patchwork style)
//  A grape quilted room with a round stitched vault door (its wheel turns), four spool pedestals under spotlights,
//  each with a nameplate and an egg, thread lights, a TOP SECRET ribbon banner and velvet-rope posts in the foreground.
//  SETS.eggVault(ctx, cam, t, o)  o: {
//    eggs: [{ col, rarity, label, on (default true), crack, red, beep, glow, tape, dent, open, inside }] (up to 4, left to right)
//    alarm 0..1 (red beacon sweeps the walls, red light pool), door 0..1 (vault door swings open), time, seed, fg (default true),
//    spot 0..1 (spotlight strength, default 1) }
//  spots: center, left, right, ped0..ped3 (feet points in front of each pedestal), pedTop: [[x, y] egg bottom centres],
//         eggW (egg width in px)
//  Built on SETKIT._interior (sets_home.js): wall at p .85, floor plane, main layer at p 1, blurred fg at p 1.45.
// =====================================================================================
var SETS = window.SETS = window.SETS || {};
(function () {
  'use strict';
  const K = SETKIT, LONG = FORMAT === 'long';
  const L2 = 3.2 * U, L3 = 2.2 * U;
  const WB = () => FLOOR - 240 * U;
  const PED_X = (LONG ? [-660, -300, 300, 660] : [-405, -150, 150, 405]).map(v => v * U);
  const PED_H = 230 * U, PED_W = 150 * U, EGG_W = 118 * U;
  const M = (c, R, x, y, size, fn) => K.morph(c, R.bp(x, y), x, y, fn, size);
  const pedY = () => WB() + 96 * U;
  SETS.eggVault = (ctx, cam, t, o = {}) => {
    const wb = WB(), alarm = clamp(o.alarm || 0), spotK = (o.spot ?? 1) * (1 - .6 * alarm);
    const eggs = (o.eggs || [{ col: '#4CC77A', rarity: 'RARE', label: 'DAD' }, { col: '#A864F0', rarity: 'EPIC', label: 'MOM' }, { col: '#FFB627', rarity: 'LEGENDARY', label: 'LEO' }, { col: '#FF4F8B', rarity: 'MYTHIC', label: 'PARK' }]);
    const doorY = wb - 470 * U, doorR = (LONG ? 300 : 250) * U;
    const py = pedY();
    const spots = { center: [CX, FLOOR], left: [CX - 260 * U, FLOOR], right: [CX + 260 * U, FLOOR], pedTop: PED_X.map(dx => [CX + dx, py - PED_H]), eggW: EGG_W };
    PED_X.forEach((dx, i) => { spots['ped' + i] = [CX + dx, FLOOR]; });
    const S = {
      spots, messKind: 'toys', messAvoid: true,
      wall: { col: '#5B3C96', pattern: 'stars', pcol: '#6A4BA8', psize: 90 * U, skirt: { h: 40 * U, col: '#3B2468' }, crown: { col: '#FFC93C', h: 30 * U }, scallop: '#FF7AA8', wain: false, seams: 360 * U, blockCol: '#6A4BA8', blockCol2: '#FFC93C' },
      floor: { kind: 'checker', col: '#3A2A72', col2: '#4B3891', size: 120 * U, shine: true },
      back: (c, R, V) => {
        applyCam(c, cam, K.PW);
        // thread lights + ribbon banner
        K.threadLights(c, CX - 900 * U, wb - 1000 * U, CX + 900 * U, wb - 990 * U, 120 * U, { lit: true, n: 18, cols: ['#FFD23F', '#FF7AA8', '#5CE1FF', '#7CF07C'] });
        const by = wb - 830 * U;
        M(c, R, CX, by, 400 * U, b => {
          c.save(); c.translate(CX, by); c.rotate(-.02);
          pathPts(c, [[-300 * U, -48 * U], [300 * U, -48 * U], [340 * U, 0], [300 * U, 48 * U], [-300 * U, 48 * U], [-340 * U, 0]]); fillStroke(c, K.bcol('#E8424F', b), L2);
          c.beginPath(); c.moveTo(-290 * U, -34 * U); c.lineTo(290 * U, -34 * U); c.moveTo(-290 * U, 34 * U); c.lineTo(290 * U, 34 * U); K.stitch(c, '#FFF6E0', 2.6 * U, .8);
          text(c, 'TOP SECRET', 0, 2 * U, 58 * U, '#FFF6E0', INK, 8 * U, TITLE, 400);
          c.restore();
        });
        // the round vault door (a giant sewing button with bolts); its wheel turns slowly, door swings open with o.door
        M(c, R, CX, doorY, doorR * 2, b => {
          const op = smooth(clamp(o.door || 0));
          circle(c, CX, doorY, doorR * 1.12); fillStroke(c, K.bcol('#2B1B52', b), L2);           // the dark doorway
          if (op > 0) { K.glow(c, CX, doorY, doorR * 1.3, '#FFD23F', .55 * op, 'source-over'); }
          c.save(); c.translate(CX - doorR * 1.1 * op, doorY); c.scale(1 - .55 * op, 1);
          circle(c, 0, 0, doorR); const g = c.createRadialGradient(-doorR * .3, -doorR * .35, doorR * .1, 0, 0, doorR); g.addColorStop(0, K.bcol('#FFE27D', b)); g.addColorStop(1, K.bcol('#E39A00', b)); c.fillStyle = g; c.fill(); c.lineWidth = L2 * 1.4; c.strokeStyle = INK; c.stroke();
          circle(c, 0, 0, doorR * .8); fillStroke(c, K.bcol('#9AA8C7', b), L2);
          circle(c, 0, 0, doorR * .72); c.setLineDash([12 * U, 9 * U]); c.lineWidth = 3 * U; c.strokeStyle = '#FFFFFF'; c.stroke(); c.setLineDash([]);
          for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; K.button(c, Math.cos(a) * doorR * .9, Math.sin(a) * doorR * .9, 16 * U, '#C9D2DE', { b, holes: 2 }); }
          c.rotate(t * .35);
          for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); rrect(c, -9 * U, 0, 18 * U, doorR * .5, 8 * U); fillStroke(c, K.bcol('#5B3C96', b), L3); }
          circle(c, 0, 0, doorR * .16); fillStroke(c, K.bcol('#FFC93C', b), L2);
          c.restore();
          K.patchStar(c, CX, doorY - doorR * 1.2, 34 * U, { b });
        });
        // side shelves with trophies + a framed "egg wanted" poster
        for (const sd of [-1, 1]) {
          const sx = CX + sd * (LONG ? 1080 : 700) * U;
          if (!K.vis(V, sx - 200 * U, sx + 200 * U)) continue;
          M(c, R, sx, wb - 400 * U, 260 * U, b => { K.shelf(c, sx - 130 * U, wb - 560 * U, 260 * U, 3 + sd, { b, items: ['trophy'] }); K.shelf(c, sx - 130 * U, wb - 330 * U, 260 * U, 5 + sd, { b }); });
        }
        // the alarm beacon: a red lamp over the door whose beam sweeps the walls
        if (alarm > 0) {
          const bx = CX, byy = doorY - doorR * 1.55, ang = t * 6;
          c.save(); c.globalCompositeOperation = 'screen';
          for (const s of [0, Math.PI]) { const a = ang + s; c.beginPath(); c.moveTo(bx, byy); c.lineTo(bx + Math.cos(a - .22) * 2600 * U, byy + Math.sin(a - .22) * 900 * U + 700 * U); c.lineTo(bx + Math.cos(a + .22) * 2600 * U, byy + Math.sin(a + .22) * 900 * U + 700 * U); c.closePath(); c.fillStyle = rgba('#FF2A3A', .32 * alarm * (.5 + .5 * Math.abs(Math.cos(a)))); c.fill(); }
          c.restore();
          rrect(c, bx - 40 * U, byy - 30 * U, 80 * U, 60 * U, 20 * U); fillStroke(c, (Math.floor(t * 4) % 2) ? '#FF2A3A' : '#B0101E', L2);
          K.glow(c, bx, byy, 220 * U, '#FF2A3A', .7 * alarm);
        }
      },
      floorFx: (c, F, R) => {
        // spotlight pools on the floor in front of each pedestal (red pool under an alarm)
        SCREEN(c); c.save(); c.globalCompositeOperation = 'screen';
        PED_X.forEach(dx => { const p = toScreen(cam, CX + dx, py + 10 * U); const r = 170 * U * (cam.z || 1); const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); g.addColorStop(0, rgba('#FFF1B8', .45 * spotK)); g.addColorStop(1, 'rgba(255,241,184,0)'); c.fillStyle = g; c.save(); c.translate(p[0], p[1]); c.scale(1, .32); c.translate(-p[0], -p[1]); c.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); c.restore(); });
        if (alarm > 0) { const p = toScreen(cam, CX, FLOOR - 60 * U), r = 900 * U * (cam.z || 1); const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); g.addColorStop(0, rgba('#FF2A3A', .35 * alarm)); g.addColorStop(1, 'rgba(255,42,58,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
        c.restore();
      },
      main: (c, R) => {
        applyCam(c, cam, 1);
        PED_X.forEach((dx, i) => {
          const x = CX + dx, e = eggs[i] || null;
          // spotlight cone from the ceiling
          if (spotK > 0) { c.save(); c.globalCompositeOperation = 'screen'; const top = py - 1500 * U, g = c.createLinearGradient(0, top, 0, py); g.addColorStop(0, rgba('#FFF1B8', 0)); g.addColorStop(1, rgba('#FFF1B8', .28 * spotK)); c.fillStyle = g; c.beginPath(); c.moveTo(x - 30 * U, top); c.lineTo(x + 30 * U, top); c.lineTo(x + 120 * U, py - PED_H); c.lineTo(x - 120 * U, py - PED_H); c.closePath(); c.fill(); c.restore(); }
          M(c, R, x, py, PED_W, b => {
            K.spool(c, x, py, PED_W, PED_H, '#C18F49', ['#E8424F', '#5CA8FF', '#FFC93C', '#7CF07C'][i % 4], { b });
            K.buttonTop && K.buttonTop(c, x, py - PED_H, PED_W * .42, PED_W * .1, '#FFC93C', { b });
            if (e && e.label) { panel(c, x - 58 * U, py - PED_H * .52, 116 * U, 40 * U, K.bcol('#FFF6E0', b), { r: 10 * U, lw: L3 }); text(c, e.label, x, py - PED_H * .52 + 21 * U, 26 * U, '#3B2468', null, 0, TITLE, 400); }
          });
          if (e && e.on !== false && PROP.egg) {
            c.save(); c.translate(x, py - PED_H + 4 * U);
            PROP.egg(Object.assign({ t, seed: i + 3, glow: .55 * spotK + (e.glow || 0) }, e))(c, EGG_W);
            c.restore();
          }
        });
      },
      fg: [[1.45, (c, R) => {
        const y = FLOOR + 330 * U;
        for (const sd of [-1, 1]) {
          const x = CX + sd * (LONG ? 900 : 520) * U;
          M(c, R, x, y, 200 * U, b => {
            rrect(c, x - 22 * U, y - 520 * U, 44 * U, 520 * U, 12 * U); fillStroke(c, K.bcol('#FFC93C', b), L2);
            circle(c, x, y - 540 * U, 44 * U); fillStroke(c, K.bcol('#FFC93C', b), L2);
          });
        }
        c.beginPath(); c.moveTo(CX - (LONG ? 900 : 520) * U, y - 440 * U); c.quadraticCurveTo(CX, y - 300 * U, CX + (LONG ? 900 : 520) * U, y - 440 * U);
        c.lineWidth = 30 * U; c.strokeStyle = INK; c.stroke(); c.lineWidth = 22 * U; c.strokeStyle = '#C3135A'; c.stroke();
      }]],
    };
    return SETKIT._interior(ctx, cam, t, o, S);
  };
})();
