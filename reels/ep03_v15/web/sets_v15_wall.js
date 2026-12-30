// =====================================================================================
//  sets_v15_wall.js · V15 back-wall parts (clean storybook style). Wall parts take (x, centre y) on the wall.
//  Every part: PARTS.add('v_<name>', fn(c, R, it, x, y, w, h), { size: [w, h], wall: true }). Colours default to the
//  scene palette (V15._cur) so a spec only names what it wants different. Listed by studio/tools/parts.py.
// =====================================================================================
(function () {
  'use strict';
  const K = SETKIT, LW = V15.LW, LW2 = V15.LW2, P = () => V15._cur;
  const add = (n, fn, w, h) => PARTS.add(n, fn, { size: [w, h], wall: true });

  // v_window: big window with mullions, sill and drapes. it: view garden|street|city, panes [cols, rows], curtains
  //   (false = none), curtain (colour), pattern plain|dots|stars, long (drapes to the floor), doghouse, frame
  add('v_window', (c, R, it, x, y, w, h) => {
    const x0 = x - w / 2, y0 = y - h / 2, fr = 20 * U;
    c.fillStyle = rgba(INK, .08); rrect(c, x0 + 12 * U, y0 + 14 * U, w, h, 16 * U); c.fill();
    V15.box(c, x0, y0, w, h, it.frame || '#FFFFFF', { r: 16 * U, shine: false, lo: .04 });
    const gx = x0 + fr, gy = y0 + fr, gw = w - 2 * fr, gh = h - 2 * fr;
    c.save(); rrect(c, gx, gy, gw, gh, 8 * U); c.clip(); V15.view(c, R, gx, gy, gw, gh, it.view || 'garden', it);
    c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.moveTo(gx + gw * .1, gy + gh); c.lineTo(gx + gw * .45, gy); c.lineTo(gx + gw * .6, gy); c.lineTo(gx + gw * .25, gy + gh); c.fill(); c.restore();
    rrect(c, gx, gy, gw, gh, 8 * U); c.lineWidth = LW2; c.strokeStyle = INK; c.stroke();
    const [cols, rows] = it.panes || [2, 2], bar = 12 * U;
    for (let i = 1; i < cols; i++) { const bx = gx + gw * i / cols; rrect(c, bx - bar / 2, gy, bar, gh, 3 * U); fillStroke(c, it.frame || '#FFFFFF', LW2); }
    for (let j = 1; j < rows; j++) { const by = gy + gh * j / rows; rrect(c, gx, by - bar / 2, gw, bar, 3 * U); fillStroke(c, it.frame || '#FFFFFF', LW2); }
    V15.box(c, x0 - 26 * U, y0 + h - 8 * U, w + 52 * U, 28 * U, it.frame || '#FFFFFF', { r: 8 * U, shine: false });
    if (it.sillPlant) { const px = x0 + w * .78, py = y0 + h - 8 * U; V15.leaves(c, px, py - 30 * U, 70 * U, '#4DBA5C', R.t, 3); V15.box(c, px - 26 * U, py - 44 * U, 52 * U, 44 * U, it.sillPlant === true ? '#FF8A5C' : it.sillPlant, { r: 8 * U, shine: false }); }
    if (it.curtains !== false) V15.drapes(c, R, x0 - 46 * U, y0 - 40 * U, w + 92 * U, h + (it.long ? 300 : 120) * U, it.curtain || P().fabric, { pattern: it.pattern, tie: it.tie || P().accent2, rod: it.rod || P().woodDark });
  }, 440, 520);

  // v_cabinets: upper kitchen cabinets with glass doors and rows of jars. it: color, glass, doors (count), jars (colours)
  add('v_cabinets', (c, R, it, x, y, w, h) => {
    const x0 = x - w / 2, y0 = y - h / 2, n = it.doors || Math.max(1, Math.round(w / 270 * (1 / U))), dw = w / n, col = it.color || '#FFFFFF';
    c.fillStyle = rgba(INK, .08); c.fillRect(x0 + 10 * U, y0 + 12 * U, w, h);
    V15.box(c, x0, y0, w, h, col, { r: 8 * U, shine: false });
    const jars = it.jars || ['#FFD45C', '#5CC8FF', '#FF8FB1', '#7ED957', '#FFA54C'];
    for (let i = 0; i < n; i++) {
      const dx = x0 + i * dw + 14 * U, gw = dw - 28 * U, gy = y0 + 16 * U, gh = h - 32 * U;
      V15.box(c, dx - 4 * U, gy - 4 * U, gw + 8 * U, gh + 8 * U, lighten(col, .02), { r: 6 * U, lw: V15.LW3, shine: false, flat: true });
      c.save(); rrect(c, dx, gy, gw, gh, 5 * U); c.fillStyle = it.glass || P().glass; c.fill(); c.clip();
      const sy = gy + gh * .56; seg(c, dx, sy, dx + gw, sy, LW2, rgba(INK, .45));
      for (let k = 0; k < 3; k++) { const jx = dx + gw * (k + .5) / 3, jw = gw * .2, jh = gh * .26; rrect(c, jx - jw / 2, sy - jh, jw, jh, 5 * U); fillStroke(c, 'rgba(255,255,255,.85)', V15.LW3); rrect(c, jx - jw / 2 - 2 * U, sy - jh - 9 * U, jw + 4 * U, 11 * U, 4 * U); fillStroke(c, jars[(i * 3 + k) % jars.length], V15.LW3); c.fillStyle = rgba(jars[(i * 3 + k + 2) % jars.length], .8); c.fillRect(jx - jw / 2 + 3 * U, sy - jh * .55, jw - 6 * U, jh * .5); }
      for (let k = 0; k < 2; k++) { ellipse(c, dx + gw * (k + .5) / 2, gy + gh * .88, gw * .2, 9 * U); fillStroke(c, jars[(i + k + 1) % jars.length], V15.LW3); }
      c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.moveTo(dx + gw * .15, gy + gh); c.lineTo(dx + gw * .55, gy); c.lineTo(dx + gw * .7, gy); c.lineTo(dx + gw * .3, gy + gh); c.fill();
      c.restore(); rrect(c, dx, gy, gw, gh, 5 * U); c.lineWidth = LW2; c.strokeStyle = INK; c.stroke();
      V15.knob(c, dx + (i % 2 ? 14 * U : gw - 14 * U), gy + gh + 2 * U, 8 * U, it.knob || '#5CC8FF');
    }
  }, 820, 300);

  // v_frames: a gallery wall cluster. it: frames [{ kind, w, h, dx, dy, color }] or count, kinds [..], seed
  add('v_frames', (c, R, it, x, y, w, h) => {
    const kinds = it.kinds || ['family', 'hills', 'heart', 'beach', 'rainbow'], cols = it.colors || ['#FFC93C', '#FF8A5C', '#5C6FE8', '#3FBFA6', '#FF8FB1'];
    const list = it.frames || (() => { const n = it.count || 3, out = []; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) / Math.max(1, n - 1); out.push({ kind: kinds[i % kinds.length], dx: a * w * .7, dy: (i % 2 ? .22 : -.18) * h, w: (i % 2 ? .3 : .38) * w, h: (i % 2 ? .42 : .55) * h }); } return out; })();
    list.forEach((f, i) => {
      const fw = (f.w > 2 ? f.w * U : f.w), fh = (f.h > 2 ? f.h * U : f.h), fx = x + (Math.abs(f.dx) > 2 ? f.dx * U : f.dx || 0) - fw / 2, fy = y + (Math.abs(f.dy) > 2 ? f.dy * U : f.dy || 0) - fh / 2;
      c.save(); c.translate(fx + fw / 2, fy); c.rotate(f.tilt ?? (hash1((it.seed || 1) * 5 + i) - .5) * .04); c.translate(-fx - fw / 2, -fy);
      c.fillStyle = rgba(INK, .1); rrect(c, fx + 8 * U, fy + 10 * U, fw, fh, 6 * U); c.fill();
      V15.box(c, fx, fy, fw, fh, f.color || cols[i % cols.length], { r: 6 * U, shine: false });
      V15.box(c, fx + 12 * U, fy + 12 * U, fw - 24 * U, fh - 24 * U, '#FFFFFF', { r: 3 * U, lw: V15.LW3, shine: false, flat: true });
      V15.picture(c, f.kind || kinds[i % kinds.length], fx + 20 * U, fy + 20 * U, fw - 40 * U, fh - 40 * U, (it.seed || 1) + i);
      rrect(c, fx + 20 * U, fy + 20 * U, fw - 40 * U, fh - 40 * U, 4 * U); c.lineWidth = V15.LW3; c.strokeStyle = INK; c.stroke();
      c.restore();
    });
  }, 520, 380);

  // v_shelf: a wall shelf with things on it. it: items ['books', 'plant', 'jar', 'trophy', 'blocks', 'clock', 'bear', 'globe'], color
  add('v_shelf', (c, R, it, x, y, w, h) => {
    const col = it.color || P().wood, x0 = x - w / 2, top = y;
    for (const bx of [x0 + 30 * U, x0 + w - 30 * U]) { c.beginPath(); c.moveTo(bx - 10 * U, top + 16 * U); c.lineTo(bx + 10 * U, top + 16 * U); c.lineTo(bx, top + 56 * U); c.closePath(); fillStroke(c, darken(col, .1), LW2); }
    const items = it.items || ['books', 'plant', 'jar'], n = items.length, slot = (w - 40 * U) / n;
    items.forEach((k, i) => {
      const sx = x0 + 20 * U + slot * i, cx = sx + slot / 2;
      if (k === 'books') V15.books(c, sx + 8 * U, sx + slot - 8 * U, top, 110 * U, (it.seed || 1) + i);
      else if (k === 'plant') { V15.leaves(c, cx, top - 52 * U, 92 * U, '#4DBA5C', R.t, i + 2); c.beginPath(); c.moveTo(cx - 34 * U, top - 56 * U); c.lineTo(cx + 34 * U, top - 56 * U); c.lineTo(cx + 26 * U, top); c.lineTo(cx - 26 * U, top); c.closePath(); fillStroke(c, it.pot || P().accent, LW2); }
      else if (k === 'jar') { rrect(c, cx - 30 * U, top - 78 * U, 60 * U, 78 * U, 14 * U); fillStroke(c, 'rgba(235,248,255,.92)', LW2); for (let j = 0; j < 4; j++) { circle(c, cx - 14 * U + (j % 2) * 26 * U, top - 18 * U - Math.floor(j / 2) * 22 * U, 11 * U); fillStroke(c, ['#FF5E6C', '#FFD45C', '#5CC8FF', '#7ED957'][j], 1.6 * U); } rrect(c, cx - 34 * U, top - 92 * U, 68 * U, 18 * U, 6 * U); fillStroke(c, P().accent2, LW2); }
      else if (k === 'trophy') { c.beginPath(); c.moveTo(cx - 32 * U, top - 104 * U); c.lineTo(cx + 32 * U, top - 104 * U); c.quadraticCurveTo(cx + 30 * U, top - 50 * U, cx, top - 44 * U); c.quadraticCurveTo(cx - 30 * U, top - 50 * U, cx - 32 * U, top - 104 * U); fillStroke(c, '#FFC93C', LW2); rrect(c, cx - 8 * U, top - 46 * U, 16 * U, 22 * U, 3 * U); fillStroke(c, '#E6A800', LW2); rrect(c, cx - 26 * U, top - 26 * U, 52 * U, 26 * U, 5 * U); fillStroke(c, P().woodDark, LW2); K.sparkle(c, cx + 22 * U, top - 96 * U, 12 * U, '#FFFFFF', .9); }
      else if (k === 'blocks') { [['#FF5E6C', -28, 0], ['#5CC8FF', 26, 0], ['#FFD45C', 0, -52]].forEach(([bc, dx, dy]) => { V15.box(c, cx + dx * U - 25 * U, top + dy * U - 52 * U, 50 * U, 50 * U, bc, { r: 6 * U, lw: LW2 }); }); }
      else if (k === 'clock') { circle(c, cx, top - 44 * U, 40 * U); fillStroke(c, '#FFFFFF', LW2); circle(c, cx, top - 44 * U, 33 * U); fillStroke(c, null, V15.LW3); seg(c, cx, top - 44 * U, cx, top - 68 * U, 3 * U); seg(c, cx, top - 44 * U, cx + 15 * U, top - 44 * U, 3 * U); }
      else if (k === 'bear') { for (const ex of [-22, 22]) { circle(c, cx + ex * U, top - 86 * U, 14 * U); fillStroke(c, '#C98D5E', LW2); } circle(c, cx, top - 68 * U, 32 * U); fillStroke(c, '#C98D5E', LW2); ellipse(c, cx, top - 20 * U, 34 * U, 24 * U); fillStroke(c, '#C98D5E', LW2); ellipse(c, cx, top - 60 * U, 13 * U, 10 * U); fillStroke(c, '#F2D2B0', 1.6 * U); circle(c, cx - 11 * U, top - 74 * U, 3.5 * U); circle(c, cx + 11 * U, top - 74 * U, 3.5 * U); c.fillStyle = INK; c.fill(); }
      else if (k === 'globe') { circle(c, cx, top - 66 * U, 40 * U); fillStroke(c, '#5CC8FF', LW2); c.fillStyle = '#7ED957'; ellipse(c, cx - 10 * U, top - 74 * U, 16 * U, 12 * U); c.fill(); ellipse(c, cx + 16 * U, top - 54 * U, 12 * U, 9 * U); c.fill(); rrect(c, cx - 20 * U, top - 18 * U, 40 * U, 18 * U, 5 * U); fillStroke(c, P().woodDark, LW2); }
    });
    V15.box(c, x0, top - 2 * U, w, 22 * U, col, { r: 5 * U, shine: false });
  }, 420, 0);

  // v_clock: round wall clock. it: color (rim), hours
  add('v_clock', (c, R, it, x, y, w) => {
    const r = w / 2, hr = (it.hours ?? 3) / 12 * TAU - Math.PI / 2, mn = ((it.hours ?? 3) % 1) * TAU - Math.PI / 2;
    c.fillStyle = rgba(INK, .1); circle(c, x + 6 * U, y + 8 * U, r); c.fill();
    circle(c, x, y, r); fillStroke(c, it.color || P().accent, LW); circle(c, x, y, r * .8); fillStroke(c, '#FFFFFF', LW2);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; circle(c, x + Math.cos(a) * r * .66, y + Math.sin(a) * r * .66, (i % 3 ? 2.4 : 4) * U); c.fillStyle = INK; c.fill(); }
    seg(c, x, y, x + Math.cos(hr) * r * .4, y + Math.sin(hr) * r * .4, 5 * U); seg(c, x, y, x + Math.cos(mn) * r * .58, y + Math.sin(mn) * r * .58, 3.4 * U);
    circle(c, x, y, 5 * U); fillStroke(c, it.color || P().accent, 0);
  }, 120, 0);

  // v_poster: a rounded poster with a simple picture. it: kind rocket|rainbow|dino|game|star|heart|flower|hills, title, color
  add('v_poster', (c, R, it, x, y, w, h) => {
    const x0 = x - w / 2, y0 = y - h / 2;
    c.save(); c.translate(x, y0); c.rotate(it.tilt ?? -.02); c.translate(-x, -y0);
    c.fillStyle = rgba(INK, .1); rrect(c, x0 + 8 * U, y0 + 10 * U, w, h, 10 * U); c.fill();
    V15.box(c, x0, y0, w, h, it.color || '#FFFFFF', { r: 10 * U, shine: false });
    const th = it.title ? h * .2 : 0;
    V15.picture(c, it.kind || 'rocket', x0 + 14 * U, y0 + 14 * U, w - 28 * U, h - 28 * U - th, it.seed || 2);
    rrect(c, x0 + 14 * U, y0 + 14 * U, w - 28 * U, h - 28 * U - th, 4 * U); c.lineWidth = V15.LW3; c.strokeStyle = INK; c.stroke();
    if (it.title) text(c, it.title, x, y0 + h - th / 2 - 10 * U, Math.min(th * .6, w / Math.max(4, it.title.length) * 1.5), it.fg || INK, null, 0, TITLE, 400);
    for (const px of [x0 + 18 * U, x0 + w - 18 * U]) { circle(c, px, y0 + 12 * U, 7 * U); fillStroke(c, it.pin || P().accent, V15.LW3); }
    c.restore();
  }, 220, 290);

  // v_garland: pennant flags or round bulbs hanging in a sag. it: kind flags|bulbs, colors, sag, n
  add('v_garland', (c, R, it, x, y, w) => {
    const x0 = x - w / 2, x1 = x + w / 2, sag = (it.sag ?? 70) * U, n = it.n || Math.round(w / (90 * U)), cols = it.colors || ['#FF5E6C', '#FFD45C', '#5CC8FF', '#7ED957', '#B794FF', '#FF8FB1'];
    const yAt = k => y + Math.sin(k * Math.PI) * sag;
    c.beginPath(); for (let i = 0; i <= 24; i++) { const k = i / 24; i ? c.lineTo(lerp(x0, x1, k), yAt(k)) : c.moveTo(x0, y); } c.lineWidth = 2.6 * U; c.strokeStyle = INK; c.stroke();
    for (let i = 0; i < n; i++) {
      const k = (i + .5) / n, px = lerp(x0, x1, k), py = yAt(k), sw = Math.sin(R.t * 1.4 + i) * .05;
      c.save(); c.translate(px, py); c.rotate(sw);
      if (it.kind === 'bulbs') { const on = .75 + .25 * Math.sin(R.t * 3 + i * 1.7); K.glow(c, 0, 16 * U, 34 * U, cols[i % cols.length], .35 * on, 'source-over'); rrect(c, -6 * U, 0, 12 * U, 10 * U, 2 * U); fillStroke(c, '#9AA3B5', 1.6 * U); ellipse(c, 0, 20 * U, 11 * U, 14 * U); fillStroke(c, lighten(cols[i % cols.length], .2 * on), 1.8 * U); }
      else { c.beginPath(); c.moveTo(-26 * U, 0); c.lineTo(26 * U, 0); c.lineTo(0, 54 * U); c.closePath(); fillStroke(c, cols[i % cols.length], LW2); circle(c, 0, 16 * U, 5 * U); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill(); }
      c.restore();
    }
  }, 900, 0);

  // v_board: chalkboard / whiteboard with a frame and words. it: kind chalk|white, text, lines [..], color (frame)
  add('v_board', (c, R, it, x, y, w, h) => {
    const x0 = x - w / 2, y0 = y - h / 2, white = it.kind === 'white';
    c.fillStyle = rgba(INK, .1); rrect(c, x0 + 10 * U, y0 + 12 * U, w, h, 10 * U); c.fill();
    V15.box(c, x0, y0, w, h, it.color || P().wood, { r: 10 * U, shine: false });
    V15.box(c, x0 + 18 * U, y0 + 18 * U, w - 36 * U, h - 36 * U, white ? '#FBFDFF' : '#3E8F6B', { r: 4 * U, lw: LW2, shine: false, flat: true });
    const ink = white ? '#4C7BF0' : 'rgba(255,255,255,.92)';
    if (it.text) text(c, it.text, x, y0 + h * .32, Math.min(h * .2, w / Math.max(5, it.text.length) * 1.6), ink, null, 0, TITLE, 400);
    const ls = it.lines || ['2 + 3 = 5', 'A B C'];
    ls.forEach((l, i) => text(c, l, x0 + w * .3 + (i % 2) * w * .35, y0 + h * (.58 + i * .0), h * .1, ink, null, 0, UIF, 700));
    c.beginPath(); c.moveTo(x0 + w * .68, y0 + h * .75); c.quadraticCurveTo(x0 + w * .78, y0 + h * .62, x0 + w * .86, y0 + h * .75); c.lineWidth = 4 * U; c.strokeStyle = ink; c.stroke();
    V15.box(c, x0 + w * .1, y0 + h - 10 * U, w * .8, 16 * U, darken(it.color || P().wood, .1), { r: 4 * U, lw: LW2, shine: false });
    rrect(c, x0 + w * .2, y0 + h - 22 * U, 34 * U, 12 * U, 3 * U); fillStroke(c, '#FFFFFF', 1.6 * U);
  }, 600, 340);

  // v_sign: a hanging or wall sign with words. it: text, color, fg
  add('v_sign', (c, R, it, x, y, w, h) => {
    const x0 = x - w / 2, y0 = y - h / 2;
    if (it.hang !== false) { seg(c, x0 + w * .2, y0, x, y0 - h * .55, 2.6 * U); seg(c, x0 + w * .8, y0, x, y0 - h * .55, 2.6 * U); circle(c, x, y0 - h * .55, 6 * U); fillStroke(c, '#C9D3E0', 1.8 * U); }
    c.save(); c.translate(x, y); c.rotate(it.tilt ?? -.015); c.translate(-x, -y);
    V15.box(c, x0, y0, w, h, it.color || P().accent, { r: 14 * U });
    text(c, it.text || 'HELLO', x, y + 2 * U, Math.min(h * .52, w / Math.max(4, (it.text || 'HELLO').length) * 1.55), it.fg || '#FFFFFF', INK, 6 * U, TITLE, 400);
    c.restore();
  }, 420, 110);

  // v_door: a clean interior door with a round knob and an optional window or name plate. it: color, sign, window, open
  PARTS.add('v_door', (c, R, it, x, yB, w, h) => {
    const x0 = x - w / 2, y0 = yB - h, col = it.color || P().accent;
    V15.box(c, x0 - 16 * U, y0 - 16 * U, w + 32 * U, h + 16 * U, '#FFFFFF', { r: 10 * U, shine: false });
    if ((it.open || 0) > 0) { c.fillStyle = it.beyond || '#5A4A70'; c.fillRect(x0, y0, w, h); }
    const ow = w * (1 - .75 * (it.open || 0));
    V15.box(c, x0, y0, ow, h, col, { r: 6 * U, shine: false });
    for (const [py, ph] of [[.08, .36], [.52, .4]]) { rrect(c, x0 + ow * .14, y0 + h * py, ow * .72, h * ph, 8 * U); c.fillStyle = rgba('#FFFFFF', .14); c.fill(); c.lineWidth = V15.LW3; c.strokeStyle = rgba(INK, .5); c.stroke(); }
    if (it.window) { rrect(c, x0 + ow * .26, y0 + h * .12, ow * .48, h * .22, 30 * U); fillStroke(c, '#CFEFFF', LW2); }
    if (it.sign) { V15.box(c, x0 + ow * .2, y0 + h * .2, ow * .6, 60 * U, '#FFFFFF', { r: 12 * U, lw: LW2, shine: false }); text(c, it.sign, x0 + ow / 2, y0 + h * .2 + 31 * U, 34 * U, it.fg || col, null, 0, TITLE, 400); }
    V15.knob(c, x0 + ow - 30 * U, y0 + h * .55, 14 * U, '#FFD45C');
  }, { size: [260, 560] });   // stands on the wall base (not a wall part)
})();
