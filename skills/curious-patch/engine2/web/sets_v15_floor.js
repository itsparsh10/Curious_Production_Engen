// =====================================================================================
//  sets_v15_floor.js · V15 floor parts: furniture against the wall (mid), front pieces over the cast's legs (front),
//  blurred corner pieces (foreground). Floor parts take (x, base y). Clean storybook style, palette defaults.
// =====================================================================================
(function () {
  'use strict';
  const K = SETKIT, LW = V15.LW, LW2 = V15.LW2, LW3 = V15.LW3, P = () => V15._cur;
  const add = (n, fn, w, h) => PARTS.add(n, fn, { size: [w, h] });
  // things standing on a top surface at y between x0 and x1
  const topItems = (c, R, items, x0, x1, y, seed = 1) => {
    const n = items.length; if (!n) return;
    items.forEach((k, i) => {
      const cx = lerp(x0, x1, (i + .5) / n) + (hash1(seed + i) - .5) * 30 * U;
      if (k === 'fruit') { ellipse(c, cx, y - 8 * U, 74 * U, 22 * U); fillStroke(c, '#FFFFFF', LW2); [['#FF5E6C', -34, 0], ['#FFD45C', 0, -10], ['#7ED957', 34, 0]].forEach(([fc, dx, dy]) => { circle(c, cx + dx * U, y - 34 * U + dy * U, 26 * U); fillStroke(c, fc, LW2); circle(c, cx + dx * U - 8 * U, y - 42 * U + dy * U, 6 * U); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill(); }); ellipse(c, cx, y - 10 * U, 74 * U, 16 * U); fillStroke(c, '#FFFFFF', LW2); }
      else if (k === 'jar') { rrect(c, cx - 48 * U, y - 150 * U, 96 * U, 150 * U, 22 * U); fillStroke(c, 'rgba(232,246,255,.9)', LW2); rrect(c, cx - 40 * U, y - 170 * U, 80 * U, 24 * U, 8 * U); fillStroke(c, P().accent, LW2); V15.box(c, cx - 34 * U, y - 104 * U, 68 * U, 34 * U, '#FFF4DC', { r: 5 * U, lw: LW3, shine: false }); text(c, 'COOKIES', cx, y - 87 * U, 14 * U, '#C0392B', null, 0, UIF, 800); for (let j = 0; j < 3; j++) { ellipse(c, cx - 18 * U + j * 18 * U, y - 22 * U - (j % 2) * 10 * U, 16 * U, 8 * U); fillStroke(c, '#C98D5E', 1.6 * U); } }
      else if (k === 'kettle') { ellipse(c, cx, y - 46 * U, 54 * U, 46 * U); fillStroke(c, P().accent2, LW2); rrect(c, cx - 50 * U, y - 12 * U, 100 * U, 12 * U, 4 * U); fillStroke(c, darken(P().accent2, .15), LW2); c.beginPath(); c.arc(cx, y - 92 * U, 26 * U, Math.PI, 0); c.lineWidth = 7 * U; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.moveTo(cx + 46 * U, y - 52 * U); c.lineTo(cx + 84 * U, y - 76 * U); c.lineTo(cx + 78 * U, y - 64 * U); c.lineTo(cx + 46 * U, y - 36 * U); fillStroke(c, P().accent2, LW2); }
      else if (k === 'toaster') { V15.box(c, cx - 56 * U, y - 80 * U, 112 * U, 80 * U, P().accent, { r: 18 * U, lw: LW2 }); for (const sx of [-20, 20]) { rrect(c, cx + sx * U - 14 * U, y - 86 * U, 28 * U, 10 * U, 3 * U); fillStroke(c, '#3A2A30', LW3); } }
      else if (k === 'plant') { V15.leaves(c, cx, y - 54 * U, 90 * U, '#4DBA5C', R.t, seed + i); c.beginPath(); c.moveTo(cx - 34 * U, y - 58 * U); c.lineTo(cx + 34 * U, y - 58 * U); c.lineTo(cx + 26 * U, y); c.lineTo(cx - 26 * U, y); c.closePath(); fillStroke(c, P().fabric2, LW2); }
      else if (k === 'mug') { rrect(c, cx - 22 * U, y - 46 * U, 44 * U, 46 * U, 8 * U); fillStroke(c, P().fabric, LW2); c.beginPath(); c.arc(cx + 24 * U, y - 24 * U, 12 * U, -Math.PI / 2, Math.PI / 2); c.lineWidth = 5 * U; c.strokeStyle = INK; c.stroke(); }
      else if (k === 'books') { for (let j = 0; j < 3; j++) V15.box(c, cx - 60 * U + j * 6 * U, y - (j + 1) * 22 * U, 120 * U - j * 12 * U, 22 * U, ['#E8584F', '#4C7BF0', '#FFC93C'][j], { r: 3 * U, lw: LW3, shine: false }); }
      else if (k === 'lamp') { rrect(c, cx - 8 * U, y - 110 * U, 16 * U, 100 * U, 4 * U); fillStroke(c, '#FFFFFF', LW3); ellipse(c, cx, y - 6 * U, 40 * U, 10 * U); fillStroke(c, P().woodDark, LW2); c.beginPath(); c.moveTo(cx - 34 * U, y - 106 * U); c.lineTo(cx + 34 * U, y - 106 * U); c.lineTo(cx + 54 * U, y - 170 * U); c.lineTo(cx - 54 * U, y - 170 * U); c.closePath(); fillStroke(c, P().accent2, LW2); }
      else if (k === 'laptop') { c.beginPath(); c.moveTo(cx - 70 * U, y); c.lineTo(cx + 70 * U, y); c.lineTo(cx + 60 * U, y - 12 * U); c.lineTo(cx - 60 * U, y - 12 * U); c.closePath(); fillStroke(c, '#C9D3E0', LW2); V15.box(c, cx - 58 * U, y - 96 * U, 116 * U, 84 * U, '#3A3F5C', { r: 6 * U, lw: LW2, shine: false }); rrect(c, cx - 50 * U, y - 88 * U, 100 * U, 66 * U, 3 * U); c.fillStyle = '#7CD3FF'; c.fill(); }
      else if (k === 'pencils') { rrect(c, cx - 22 * U, y - 52 * U, 44 * U, 52 * U, 6 * U); fillStroke(c, P().fabric2, LW2); ['#FF5E6C', '#FFD45C', '#5CC8FF'].forEach((pc, j) => { c.save(); c.translate(cx - 12 * U + j * 12 * U, y - 52 * U); c.rotate((j - 1) * .2); rrect(c, -4 * U, -46 * U, 8 * U, 46 * U, 2 * U); fillStroke(c, pc, LW3); c.restore(); }); }
      else if (k === 'egg') { if (PROP.egg) { c.save(); c.translate(cx, y); PROP.egg({ t: R.t, rarity: 'common' })(c, 80 * U); c.restore(); } }
    });
  };

  // v_items: a few things standing exactly at x on a surface whose top is the part's base (put it in 'front' with the
  //   same dy - h as the front piece, so a hero object can rest on it). it: items [...], w
  add('v_items', (c, R, it, x, yB, w) => {
    topItems(c, R, it.items || ['books'], x - w / 2, x + w / 2, yB, it.seed || 7);
  }, 160, 0);
  V15.topItems = topItems;

  // v_counter: kitchen counter (base cabinets + top). it: color (cabinets), top (worktop colour), items [fruit, jar, kettle, toaster, plant, mug], doors
  add('v_counter', (c, R, it, x, yB, w, h) => {
    const x0 = x - w / 2, col = it.color || P().cabinet, tc = it.top || P().wood, th = 30 * U;
    V15.shadow(c, x, yB + 4 * U, w * .52, 18 * U, .14);
    V15.box(c, x0, yB - h + th, w, h - th, col, { r: 4 * U, shine: false });
    const n = it.doors || Math.max(1, Math.round(w / (200 * U))), dw = (w - 24 * U) / n;
    for (let i = 0; i < n; i++) { const dx = x0 + 12 * U + i * dw; V15.box(c, dx + 6 * U, yB - h + th + 16 * U, dw - 12 * U, h - th - 40 * U, lighten(col, .05), { r: 8 * U, lw: LW2, shine: false }); V15.knob(c, dx + (i % 2 ? 26 * U : dw - 26 * U), yB - h + th + 46 * U, 9 * U, '#FFFFFF'); }
    c.fillStyle = darken(col, .3); c.fillRect(x0 + 8 * U, yB - 20 * U, w - 16 * U, 20 * U);
    V15.box(c, x0 - 14 * U, yB - h, w + 28 * U, th, tc, { r: 6 * U, shine: false });
    topItems(c, R, it.items || [], x0 + 40 * U, x0 + w - 40 * U, yB - h, it.seed || 1);
  }, 1100, 300);

  // v_sofa: a long clean sofa. it: color, cushions (count), pillows [colours]
  add('v_sofa', (c, R, it, x, yB, w) => {
    const col = it.color || P().fabric2, dk = darken(col, .14), x0 = x - w / 2, arm = 78 * U, seatY = yB - 70 * U, backTop = seatY - 190 * U;
    V15.shadow(c, x, yB + 4 * U, w * .55, 22 * U, .18);
    for (const lx of [x0 + 40 * U, x0 + w - 40 * U]) { rrect(c, lx - 10 * U, yB - 22 * U, 20 * U, 22 * U, 4 * U); fillStroke(c, P().woodDark, LW3); }
    V15.box(c, x0 + arm * .5, backTop, w - arm, seatY - backTop + 40 * U, col, { r: 36 * U, shine: false });
    const n = it.cushions || (w > 600 * U ? 3 : 2), cw = (w - arm * 2) / n;
    for (let i = 0; i < n; i++) V15.box(c, x0 + arm + cw * i + 4 * U, backTop + 18 * U, cw - 8 * U, seatY - backTop - 20 * U, lighten(col, .06), { r: 24 * U, lw: LW2, shine: false });
    V15.box(c, x0 + arm * .6, seatY - 6 * U, w - arm * 1.2, 70 * U, dk, { r: 16 * U, shine: false });
    for (let i = 0; i < n; i++) V15.box(c, x0 + arm + cw * i + 3 * U, seatY - 24 * U, cw - 6 * U, 46 * U, lighten(col, .1), { r: 18 * U, lw: LW2 });
    for (const ax of [x0, x0 + w - arm]) V15.box(c, ax, seatY - 90 * U, arm, yB - 14 * U - seatY + 90 * U, col, { r: 32 * U });
    (it.pillows || [P().accent2, P().accent]).forEach((pc, i) => { const px = i ? x0 + w - arm - 60 * U : x0 + arm + 60 * U; c.save(); c.translate(px, seatY - 64 * U); c.rotate((i ? 1 : -1) * .14); V15.box(c, -46 * U, -46 * U, 92 * U, 92 * U, pc, { r: 26 * U, lw: LW2 }); circle(c, 0, 0, 8 * U); c.fillStyle = rgba('#FFFFFF', .6); c.fill(); c.restore(); });
  }, 720, 0);

  // v_table: coffee table (low) or dining table with a cloth (it.cloth colour, it.pattern 'gingham'|'dots'). it: items, h, color
  add('v_table', (c, R, it, x, yB, w, h) => {
    const col = it.color || P().wood, top = yB - h, x0 = x - w / 2;
    V15.shadow(c, x, yB + 4 * U, w * .5, 16 * U, .16);
    if (it.cloth) {
      V15.box(c, x0, top, w, h, it.cloth, { r: 10 * U, shine: false });
      c.save(); rrect(c, x0, top, w, h, 10 * U); c.clip();
      if (it.pattern === 'gingham') K.gingham(c, x0, top, w, h, it.check || P().fabric2, 34 * U, .4);
      else if (it.pattern === 'dots') { c.fillStyle = rgba(it.check || P().accent, .5); for (let yy = top + 30 * U; yy < yB; yy += 54 * U) for (let xx = x0 + 20 * U; xx < x0 + w; xx += 60 * U) { circle(c, xx + ((yy - top) / (54 * U) % 2) * 30 * U, yy, 8 * U); c.fill(); } }
      // soft folds (vertical light and shade), a lace band under the top and a scalloped hem
      for (let fx = x0; fx < x0 + w; fx += 120 * U) { const g = c.createLinearGradient(fx, 0, fx + 120 * U, 0); g.addColorStop(0, rgba('#FFFFFF', .1)); g.addColorStop(.5, rgba(INK, .06)); g.addColorStop(1, rgba('#FFFFFF', .1)); c.fillStyle = g; c.fillRect(fx, top, 120 * U, h); }
      c.fillStyle = rgba('#FFFFFF', .9); c.fillRect(x0, top + 8 * U, w, 26 * U);
      c.beginPath(); for (let lx = x0 + 18 * U; lx < x0 + w; lx += 36 * U) { c.moveTo(lx + 9 * U, top + 34 * U); c.arc(lx, top + 34 * U, 9 * U, 0, Math.PI); } c.fill();
      const g2 = c.createLinearGradient(0, top, 0, yB); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, rgba(INK, .14)); c.fillStyle = g2; c.fillRect(x0, top, w, h);
      c.restore(); rrect(c, x0, top, w, h, 10 * U); c.lineWidth = LW; c.strokeStyle = INK; c.stroke();
      seg(c, x0 + 4 * U, top + 34 * U, x0 + w - 4 * U, top + 34 * U, LW3, rgba(INK, .35));
      V15.box(c, x0 - 16 * U, top - 24 * U, w + 32 * U, 30 * U, col, { r: 8 * U, shine: false });
    } else {
      for (const lx of [x0 + 34 * U, x0 + w - 34 * U]) V15.box(c, lx - 12 * U, top, 24 * U, h, darken(col, .1), { r: 5 * U, lw: LW2, shine: false });
      V15.box(c, x0, top - 30 * U, w, 34 * U, col, { r: 8 * U });
      seg(c, x0 + 20 * U, top + 4 * U, x0 + w - 20 * U, top + 4 * U, LW2, rgba(INK, .4));
    }
    topItems(c, R, it.items || [], x0 + 40 * U, x0 + w - 40 * U, top - (it.cloth ? 24 : 30) * U, it.seed || 3);
  }, 560, 130);

  // v_lamp: floor lamp. it: color (shade), lit, h
  add('v_lamp', (c, R, it, x, yB, w, h) => {
    const hh = (it.h || 520) * U, shade = it.color || P().accent2, top = yB - hh;
    if (it.lit || R.lit) K.glow(c, x, top + 40 * U, 300 * U, '#FFE9A8', .5, 'screen');
    V15.shadow(c, x, yB + 2 * U, 70 * U, 12 * U, .16);
    ellipse(c, x, yB - 8 * U, 62 * U, 14 * U); fillStroke(c, P().woodDark, LW2);
    rrect(c, x - 7 * U, top + 70 * U, 14 * U, hh - 76 * U, 5 * U); fillStroke(c, P().metal, LW2);
    c.beginPath(); c.moveTo(x - 60 * U, top + 80 * U); c.lineTo(x + 60 * U, top + 80 * U); c.lineTo(x + 92 * U, top - 40 * U); c.lineTo(x - 92 * U, top - 40 * U); c.closePath(); fillStroke(c, shade, LW);
    c.save(); c.clip(); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x - 70 * U, top - 40 * U, 30 * U, 140 * U); c.restore();
  }, 0, 0);

  // v_plant: potted floor plant. it: kind round|tall, pot, color, s
  add('v_plant', (c, R, it, x, yB, w) => {
    const s = w, pc = it.pot || P().accent, ph = s * .42;
    V15.shadow(c, x, yB + 2 * U, s * .36, 12 * U, .16);
    V15.leaves(c, x, yB - ph + 6 * U, s * (it.kind === 'tall' ? 1.25 : .95), it.color || '#4DBA5C', R.t, it.seed || 4, it.kind || 'round');
    c.beginPath(); c.moveTo(x - s * .3, yB - ph); c.lineTo(x + s * .3, yB - ph); c.lineTo(x + s * .23, yB); c.lineTo(x - s * .23, yB); c.closePath(); fillStroke(c, pc, LW);
    rrect(c, x - s * .33, yB - ph - 14 * U, s * .66, 26 * U, 8 * U); fillStroke(c, lighten(pc, .1), LW2);
  }, 220, 0);

  // v_bed: kid's bed. it: color (quilt), frame, pattern squares|stars|plain, foot (true: only the foot end, a front piece)
  add('v_bed', (c, R, it, x, yB, w) => {
    const q = it.color || P().fabric, fr = it.frame || P().wood, x0 = x - w / 2;
    if (it.foot) {
      const h = it.h ? it.h * U : 250 * U; V15.box(c, x0, yB - h, w, h, q, { r: 26 * U, shine: false });
      c.save(); rrect(c, x0, yB - h, w, h, 26 * U); c.clip();
      // a patchwork quilt: squares in the palette's soft colours, each with a small motif, a folded band at the top
      const qc = it.colors || [q, lighten(P().accent2, .35), lighten(P().accent, .4), lighten(P().fabric, .3), '#FFFFFF'], s = (it.square || 110) * U;
      for (let i = 0; i * s < w + s; i++) for (let j = 0; j * s < h + s; j++) {
        const sx = x0 + i * s - s * .3, sy = yB - h + 70 * U + j * s, k = Math.floor(hash1(i * 7.3 + j * 3.1) * qc.length);
        c.fillStyle = qc[k]; c.fillRect(sx, sy, s, s);
        const m = (i * 3 + j) % 4; c.fillStyle = rgba('#FFFFFF', .55); c.beginPath();
        if (it.pattern === 'stars' && m === 0) K.starPath(c, sx + s / 2, sy + s / 2, s * .16, .45, 0); else if (m === 1) K.heartPath(c, sx + s / 2, sy + s / 2, s * .14); else circle(c, sx + s / 2, sy + s / 2, s * .07);
        c.fill();
        c.strokeStyle = rgba(INK, .22); c.lineWidth = 2 * U; c.strokeRect(sx, sy, s, s);
      }
      V15.box(c, x0 - 4 * U, yB - h + 14 * U, w + 8 * U, 70 * U, '#FFFFFF', { r: 14 * U, lw: LW2, shine: false });   // folded sheet
      const g = c.createLinearGradient(0, yB - h, 0, yB); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, rgba(INK, .12)); c.fillStyle = g; c.fillRect(x0, yB - h, w, h);
      c.restore();
      V15.box(c, x0 - 20 * U, yB - h - 14 * U, w + 40 * U, 44 * U, fr, { r: 16 * U });     // footboard rail: its top is the surface (yB - h - 14)
      for (const ex of [x0 - 6 * U, x0 + w + 6 * U]) { circle(c, ex, yB - h - 22 * U, 26 * U); fillStroke(c, lighten(fr, .08), LW); }
      return;
    }
    const hb = 330 * U, mt = yB - 150 * U;
    V15.shadow(c, x, yB + 4 * U, w * .55, 20 * U, .16);
    V15.box(c, x0 - 10 * U, mt - hb, 70 * U, hb + 150 * U, fr, { r: 30 * U });
    V15.box(c, x0 + 30 * U, mt - 30 * U, w - 30 * U, 110 * U, '#FFFFFF', { r: 20 * U, shine: false });
    V15.box(c, x0 + 60 * U, mt - 92 * U, 160 * U, 80 * U, '#FFFFFF', { r: 30 * U, lw: LW2 });
    V15.box(c, x0 + 150 * U, mt - 26 * U, w - 150 * U, 120 * U, q, { r: 22 * U });
    V15.box(c, x0 + w - 40 * U, mt - 60 * U, 50 * U, 210 * U, fr, { r: 18 * U });
  }, 640, 0);

  // v_nightstand: small drawers with a lamp and a clock. it: color
  add('v_nightstand', (c, R, it, x, yB, w, h) => {
    const col = it.color || P().cabinet, x0 = x - w / 2, hh = h || 200 * U;
    V15.shadow(c, x, yB + 2 * U, w * .55, 12 * U, .15);
    V15.box(c, x0, yB - hh, w, hh, col, { r: 8 * U, shine: false });
    for (let j = 0; j < 2; j++) { V15.box(c, x0 + 12 * U, yB - hh + 20 * U + j * hh * .44, w - 24 * U, hh * .36, lighten(col, .04), { r: 6 * U, lw: LW2, shine: false }); V15.knob(c, x, yB - hh + 20 * U + j * hh * .44 + hh * .18, 8 * U, P().accent2); }
    topItems(c, R, it.items || ['lamp'], x0 + 20 * U, x0 + w - 20 * U, yB - hh, 2);
  }, 190, 200);

  // v_desk: desk with a drawer pedestal. it: color, items [laptop, lamp, books, pencils]
  add('v_desk', (c, R, it, x, yB, w, h) => {
    const col = it.color || P().wood, x0 = x - w / 2;
    V15.shadow(c, x, yB + 4 * U, w * .5, 14 * U, .15);
    V15.box(c, x0 + w - 170 * U, yB - h + 24 * U, 150 * U, h - 24 * U, lighten(col, .04), { r: 6 * U, shine: false });
    for (let j = 0; j < 2; j++) { rrect(c, x0 + w - 158 * U, yB - h + 46 * U + j * (h - 60 * U) / 2, 126 * U, (h - 80 * U) / 2, 6 * U); fillStroke(c, lighten(col, .08), LW2); V15.knob(c, x0 + w - 95 * U, yB - h + 46 * U + j * (h - 60 * U) / 2 + (h - 80 * U) / 4, 8 * U); }
    V15.box(c, x0 + 20 * U, yB - h + 24 * U, 24 * U, h - 24 * U, darken(col, .1), { r: 5 * U, lw: LW2, shine: false });
    V15.box(c, x0, yB - h, w, 30 * U, col, { r: 6 * U });
    topItems(c, R, it.items || ['books', 'laptop', 'pencils'], x0 + 30 * U, x0 + w - 30 * U, yB - h, it.seed || 5);
  }, 520, 230);

  // v_bookcase: tall shelves full of books and a few toys. it: color, shelves, toys
  add('v_bookcase', (c, R, it, x, yB, w, h) => {
    const col = it.color || P().wood, x0 = x - w / 2, n = it.shelves || 4, sh = (h - 40 * U) / n;
    V15.shadow(c, x, yB + 4 * U, w * .55, 14 * U, .16);
    V15.box(c, x0, yB - h, w, h, col, { r: 8 * U, shine: false });
    for (let j = 0; j < n; j++) {
      const sy = yB - 20 * U - j * sh; rrect(c, x0 + 16 * U, sy - sh + 14 * U, w - 32 * U, sh - 14 * U, 4 * U); c.fillStyle = darken(col, .22); c.fill();
      if (it.toys !== false && j === 1) { V15.books(c, x0 + 22 * U, x0 + w * .55, sy, sh * .78, (it.seed || 1) + j); V15.box(c, x0 + w * .64, sy - 52 * U, 50 * U, 50 * U, '#FFD45C', { r: 6 * U, lw: LW2 }); circle(c, x0 + w * .84, sy - 30 * U, 28 * U); fillStroke(c, '#FF5E6C', LW2); }
      else V15.books(c, x0 + 22 * U, x0 + w - 22 * U, sy, sh * .8, (it.seed || 1) + j);
      V15.box(c, x0 + 8 * U, sy - 4 * U, w - 16 * U, 16 * U, lighten(col, .06), { r: 4 * U, lw: LW2, shine: false });
    }
  }, 320, 600);

  // v_fridge: tall fridge with magnets and a drawing. it: color
  add('v_fridge', (c, R, it, x, yB, w, h) => {
    const col = it.color || '#FFFFFF', x0 = x - w / 2;
    V15.shadow(c, x, yB + 4 * U, w * .55, 14 * U, .16);
    V15.box(c, x0, yB - h, w, h, col, { r: 26 * U });
    seg(c, x0 + 6 * U, yB - h * .62, x0 + w - 6 * U, yB - h * .62, LW, INK);
    for (const [hy, hh] of [[yB - h * .62 - 150 * U, 110 * U], [yB - h * .62 + 30 * U, 160 * U]]) { rrect(c, x0 + w - 36 * U, hy, 14 * U, hh, 7 * U); fillStroke(c, P().metal, LW2); }
    V15.box(c, x0 + 30 * U, yB - h + 60 * U, 110 * U, 90 * U, '#FFFFFF', { r: 4 * U, lw: LW2, shine: false }); V15.picture(c, 'family', x0 + 38 * U, yB - h + 68 * U, 94 * U, 74 * U, 3);
    [['#FF5E6C', 50, 40], ['#5CC8FF', 120, 210], ['#FFD45C', 60, 300]].forEach(([mc, dx, dy]) => { circle(c, x0 + dx * U, yB - h + dy * U, 12 * U); fillStroke(c, mc, LW3); });
  }, 270, 560);

  // v_stove: oven with a window, knobs and a pot. it: color, on
  add('v_stove', (c, R, it, x, yB, w, h) => {
    const col = it.color || '#FFFFFF', x0 = x - w / 2;
    V15.box(c, x0, yB - h, w, h, col, { r: 10 * U });
    for (let i = 0; i < 4; i++) V15.knob(c, x0 + w * (.2 + i * .2), yB - h + 30 * U, 10 * U, '#3A3F5C');
    V15.box(c, x0 + 26 * U, yB - h + 66 * U, w - 52 * U, h - 100 * U, '#3A3F5C', { r: 12 * U, lw: LW2 });
    rrect(c, x0 + 40 * U, yB - h + 80 * U, w - 80 * U, h - 140 * U, 8 * U); c.fillStyle = it.on ? '#FF9E5A' : '#5A6080'; c.fill();
    V15.box(c, x - 70 * U, yB - h - 70 * U, 140 * U, 70 * U, P().accent, { r: 12 * U, lw: LW2 }); rrect(c, x - 82 * U, yB - h - 80 * U, 164 * U, 16 * U, 6 * U); fillStroke(c, darken(P().accent, .15), LW2);
    if (it.on) for (let i = 0; i < 3; i++) { const k = (R.t * .7 + i / 3) % 1; c.globalAlpha = .5 * (1 - k); circle(c, x - 30 * U + i * 30 * U, yB - h - 90 * U - k * 120 * U, (14 + 16 * k) * U); c.fillStyle = '#FFFFFF'; c.fill(); c.globalAlpha = 1; }
  }, 280, 300);

  // v_dresser: chest of drawers. it: color, items
  add('v_dresser', (c, R, it, x, yB, w, h) => {
    const col = it.color || P().cabinet, x0 = x - w / 2;
    V15.shadow(c, x, yB + 4 * U, w * .52, 14 * U, .15);
    V15.box(c, x0, yB - h, w, h, col, { r: 10 * U, shine: false });
    for (let j = 0; j < 3; j++) { const dy = yB - h + 18 * U + j * (h - 36 * U) / 3; V15.box(c, x0 + 14 * U, dy, w - 28 * U, (h - 36 * U) / 3 - 10 * U, lighten(col, .05), { r: 6 * U, lw: LW2, shine: false }); for (const kx of [-.22, .22]) V15.knob(c, x + kx * w, dy + ((h - 36 * U) / 3 - 10 * U) / 2, 8 * U, P().accent2); }
    topItems(c, R, it.items || ['plant', 'books'], x0 + 30 * U, x0 + w - 30 * U, yB - h, it.seed || 6);
  }, 380, 270);

  // v_toybox: an open toy chest with a ball, a block and a bear ear peeking out. it: color
  add('v_toybox', (c, R, it, x, yB, w, h) => {
    const col = it.color || P().accent, x0 = x - w / 2;
    if (it.toys !== false) { circle(c, x - w * .2, yB - h - 6 * U, 34 * U); fillStroke(c, '#5CC8FF', LW2);
      V15.box(c, x + w * .02, yB - h - 52 * U, 56 * U, 56 * U, '#FFD45C', { r: 8 * U, lw: LW2 });
      circle(c, x + w * .3, yB - h - 14 * U, 22 * U); fillStroke(c, '#C98D5E', LW2); }
    V15.shadow(c, x, yB + 4 * U, w * .55, 12 * U, .15);
    V15.box(c, x0, yB - h, w, h, col, { r: 12 * U });
    if (it.label !== false) { const lh = Math.min(h * .3, 90 * U), lw = Math.min(w * .4, 260 * U); V15.box(c, x - lw / 2, yB - h * .62, lw, lh, '#FFFFFF', { r: 8 * U, lw: LW2, shine: false }); text(c, it.label || 'TOYS', x, yB - h * .62 + lh / 2, lh * .56, col, null, 0, TITLE, 400); }
  }, 280, 170);

  // v_stool: a little step stool. it: color
  add('v_stool', (c, R, it, x, yB, w, h) => {
    const col = it.color || P().accent3, x0 = x - w / 2;
    V15.shadow(c, x, yB + 2 * U, w * .55, 10 * U, .15);
    for (const lx of [x0 + 18 * U, x0 + w - 18 * U]) V15.box(c, lx - 10 * U, yB - h, 20 * U, h, darken(col, .08), { r: 5 * U, lw: LW2, shine: false });
    V15.box(c, x0 + 10 * U, yB - h * .5, w - 20 * U, 18 * U, col, { r: 5 * U, lw: LW2, shine: false });
    V15.box(c, x0 - 6 * U, yB - h - 22 * U, w + 12 * U, 30 * U, col, { r: 8 * U });
  }, 170, 190);

  // v_hedge: an outdoor bush with flowers (front piece / foreground outdoors). it: color, flowers
  add('v_hedge', (c, R, it, x, yB, w, h) => {
    const col = it.color || '#3FAE4F', r0 = w / 4;
    c.beginPath(); for (let i = 0; i < 4; i++) c.arc(x - w / 2 + r0 * (i + .5) * 2 * .95, yB - r0 * (i % 2 ? 1.2 : .95), r0 * (i % 2 ? 1.05 : .9), 0, TAU); c.rect(x - w / 2, yB - r0, w, r0);
    fillStroke(c, col, LW);
    for (let i = 0; i < Math.round(w / (60 * U)); i++) { circle(c, x - w / 2 + hash1(i * 3.7 + x) * w, yB - r0 * (.3 + hash1(i * 2.3) * 1.2), 9 * U); fillStroke(c, (it.flowers || ['#FF8FB1', '#FFD45C', '#FFFFFF'])[i % 3], LW3); }
  }, 600, 220);

  // v_fence: white picket fence. it: color, h
  add('v_fence', (c, R, it, x, yB, w, h) => {
    const col = it.color || '#FFFFFF', hh = h || 230 * U, n = Math.round(w / (70 * U)), x0 = x - w / 2;
    for (const ry of [.35, .72]) V15.box(c, x0, yB - hh * ry - 12 * U, w, 24 * U, col, { r: 6 * U, lw: LW2, shine: false });
    for (let i = 0; i < n; i++) { const px = x0 + (i + .5) * w / n, pw = 44 * U; c.beginPath(); c.moveTo(px - pw / 2, yB); c.lineTo(px - pw / 2, yB - hh + pw * .5); c.lineTo(px, yB - hh); c.lineTo(px + pw / 2, yB - hh + pw * .5); c.lineTo(px + pw / 2, yB); c.closePath(); fillStroke(c, col, LW2); }
  }, 1100, 230);
})();
// v_pedestal: a display stand with a glass dome and a spotlight (treasure, trophies, the hero object on show).
//   it: color, trim, label, item ('egg' | 'star' | 'trophy'), rarity, lit
PARTS.add('v_pedestal', (c, R, it, x, yB, w, h) => {
  const P = V15._cur, col = it.color || P.cabinet, trim = it.trim || P.accent, top = yB - h, LW = V15.LW, LW2 = V15.LW2;
  if (it.lit !== false) { c.save(); c.globalCompositeOperation = 'screen'; const g = c.createLinearGradient(0, top - 700 * U, 0, top); g.addColorStop(0, 'rgba(255,240,190,0)'); g.addColorStop(1, 'rgba(255,240,190,.35)');
    c.fillStyle = g; c.beginPath(); c.moveTo(x - 40 * U, top - 700 * U); c.lineTo(x + 40 * U, top - 700 * U); c.lineTo(x + w * .7, top); c.lineTo(x - w * .7, top); c.closePath(); c.fill(); c.restore(); }
  SETKIT.shadow(c, x, yB + 4 * U, w * .6, 14 * U, .2);
  V15.box(c, x - w / 2, top + 30 * U, w, h - 30 * U, col, { r: 8 * U });
  V15.box(c, x - w / 2 - 14 * U, top, w + 28 * U, 36 * U, trim, { r: 8 * U });
  V15.box(c, x - w / 2 - 14 * U, yB - 30 * U, w + 28 * U, 30 * U, trim, { r: 8 * U, shine: false });
  if (it.label) { V15.box(c, x - w * .36, top + h * .45, w * .72, 44 * U, '#FFFFFF', { r: 8 * U, lw: LW2, shine: false }); text(c, it.label, x, top + h * .45 + 23 * U, 22 * U, darken(trim, .3), null, 0, TITLE, 400); }
  const k = it.item || 'egg', s = w * .62;
  if (k === 'egg' && PROP.egg) { c.save(); c.translate(x, top); PROP.egg(Object.assign({ t: R.t, rarity: it.rarity || 'legendary' }, it.opts || {}))(c, s); c.restore(); }
  else if (k === 'star') { c.beginPath(); SETKIT.starPath(c, x, top - s * .55, s * .45, .45, 0); fillStroke(c, '#FFC93C', LW); }
  if (it.dome !== false) { c.beginPath(); c.moveTo(x - w * .44, top); c.lineTo(x - w * .44, top - s * .9); c.arc(x, top - s * .9, w * .44, Math.PI, 0); c.lineTo(x + w * .44, top); c.fillStyle = 'rgba(220,240,255,.22)'; c.fill(); c.lineWidth = V15.LW2; c.strokeStyle = rgba(INK, .7); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.5)'; rrect(c, x - w * .32, top - s * 1.1, 12 * U, s * .7, 6 * U); c.fill(); }
}, { size: [200, 300] });
