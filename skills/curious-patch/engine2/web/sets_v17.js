// =====================================================================================
//  sets_v17.js · V17 "patchwork light" rooms. Same scene data as V15, better painting.
//  Active for plans with a "v16" block (window.V16_CONFIG) and scenes with "style": "v15".
//  A scene opts out with "polish": false. No new fields are needed.
//
//  What it adds (each one is a measured gap against the reference Shorts, see studio/VISUAL_BIBLE.md section 14):
//    - our own two-tone palettes: a mood colour on the upper wall, an anchor colour on the lower wall, a darker floor
//    - cel shading and tinted outlines on every furniture box, soft drop shadows behind wall objects
//    - panelled lower wall, cornice, baseboard, corner shade, window light on wall and floor
//    - a floor in perspective (boards or checker) with a light pool and contact shade at the wall
//    - front pieces drawn as real furniture (top surface, body, legs, floor visible) instead of a full-width slab
//    - close shots soften the room behind the face; abstract backdrops keep the room visible behind the colour
//    - a last gentle vignette so the centre reads first and captions stay readable
// =====================================================================================
var V17 = window.V17 = window.V17 || {};
(function () {
  'use strict';
  const K = SETKIT;
  const SH = '#3A1F4A';                                    // one shadow colour for the whole world (violet brown)
  const HIDE = k => typeof window !== 'undefined' && window.__HIDE && window.__HIDE[k];
  const planOn = () => typeof window !== 'undefined' && !!window.V16_CONFIG;
  V17.on = sp => planOn() && !!sp && sp.style === 'v15' && sp.polish !== false;
  V17.active = false;

  // ---------------------------------------------------------------- palettes: our own colours, chosen by feeling
  // Upper wall = the feeling. Lower wall (dado) = a deeper partner that grounds it. Floor = darkest big area.
  // The cast's identity colours (Pip cobalt, Mina yellow, Mom pink, Dad green) stay the strongest things on screen.
  const P = (mood, o) => Object.assign({ mood, trim: '#FFF4E2', metal: '#D3CBE0', glass: '#E6F5FF' }, o);
  V17.PALETTES = {
    cozy_living: P('home and belonging: apricot warmth over a deep lagoon anchor (orange is the complement of Pip)', {
      wall: '#F5B183', wallDot: '#FAC9A4', dado: '#2F7C86', dadoHi: '#3F95A0', band: '#FFEBD2', bandLine: '#E2C3A0', skirt: '#1F5A64',
      floor: '#C98454', floor2: '#B87446', wood: '#B9723F', woodDark: '#7C4526', cabinet: '#F6E7D0', fabric: '#E9596F', fabric2: '#7C5CBF',
      accent: '#FF6F59', accent2: '#FFC247', accent3: '#4FAE74' }),
    dreamy_bedroom: P('wonder and safety: orchid lilac over plum, warmed by peach and marigold', {
      wall: '#C7ABEB', wallDot: '#DCC8F6', dado: '#6B4C9F', dadoHi: '#8465B8', band: '#F1E7FF', bandLine: '#C9B4EC', skirt: '#4B337A',
      floor: '#D39966', floor2: '#C28857', wood: '#D29A62', woodDark: '#8D5B34', cabinet: '#FFF4E6', fabric: '#FF9C7C', fabric2: '#3FAFC4',
      accent: '#FFB938', accent2: '#FF7299', accent3: '#59C79A' }),
    sunny_kitchen: P('fresh morning: sea glass and cream, tomato coral cupboards on a terracotta checker', {
      wall: '#97D8BF', wallDot: '#B7E7D4', dado: '#3F9C86', dadoHi: '#52B29B', band: '#FFF6E6', bandLine: '#D8CBB4', skirt: '#2F7867',
      floor: '#DB9260', floor2: '#FAE8C8', floorKind: 'checker', wood: '#D89A57', woodDark: '#98602F', cabinet: '#E66A5A', fabric: '#FFC94F', fabric2: '#FF8772',
      accent: '#E9505F', accent2: '#FFBE33', accent3: '#3FA85E' }),
    bright_school: P('focus: clear sky over chalk green, red only on what matters', {
      wall: '#A5D2F3', wallDot: '#C4E2F8', dado: '#3E8A70', dadoHi: '#4FA183', band: '#EAF6FF', bandLine: '#B9D4EA', skirt: '#2B6450',
      floor: '#D6A06A', floor2: '#C68F5B', wood: '#C98B4E', woodDark: '#8D5A2D', cabinet: '#F7F1E4', fabric: '#E8535B', fabric2: '#FFC93C',
      accent: '#E8535B', accent2: '#4A74E8', accent3: '#4DB867' }),
    playful_den: P('mischief: tangerine energy over berry, with a grape sofa as the surprise', {
      wall: '#FFBC7A', wallDot: '#FFD3A8', dado: '#8E3363', dadoHi: '#A8467A', band: '#FFF0DC', bandLine: '#EBC79F', skirt: '#66224A',
      floor: '#B9754B', floor2: '#A6663F', wood: '#BC7B42', woodDark: '#834B23', cabinet: '#FFF0DC', fabric: '#23B6A8', fabric2: '#8D5FE0',
      accent: '#FF5F63', accent2: '#FFC53A', accent3: '#3D8BE8' }),
    library_calm: P('curiosity and hiding: moss sage over deep pine, honey shelves, one red book is the loud thing', {
      wall: '#9FBE8E', wallDot: '#B7D0A8', dado: '#3F6A52', dadoHi: '#508267', band: '#F3E7CC', bandLine: '#C9AE83', skirt: '#2B4A39',
      floor: '#B5734B', floor2: '#A2633F', wood: '#A96C3C', woodDark: '#6F4222', cabinet: '#EFE2C6', fabric: '#D9484A', fabric2: '#3F69D6',
      accent: '#D9484A', accent2: '#FFC13B', accent3: '#3F69D6' }),
    hallway_welcome: P('arrival: butter cream over teal blue, the door colour leads the eye', {
      wall: '#F6D282', wallDot: '#FAE1A8', dado: '#388AA3', dadoHi: '#47A0BA', band: '#FFF6DF', bandLine: '#E5CE94', skirt: '#27667B',
      floor: '#C98756', floor2: '#B77749', wood: '#C4854D', woodDark: '#86552C', cabinet: '#FFF8EA', fabric: '#FF7F52', fabric2: '#4D5FD6',
      accent: '#F2644B', accent2: '#FFC23A', accent3: '#FF6F9C' }),
    secret_vault: P('a secret worth something: deep indigo, plum and gold', {
      wall: '#5A489F', wallDot: '#6E5CB4', dado: '#33256B', dadoHi: '#433282', band: '#4A3A8E', bandLine: '#3A2C77', skirt: '#221850',
      trim: '#F7CF6B', floor: '#3A2A70', floor2: '#2F2160', wood: '#8A5638', woodDark: '#5B3522', cabinet: '#5B47A8', fabric: '#C92D6A', fabric2: '#FFC547',
      accent: '#FFC547', accent2: '#FF60A6', accent3: '#56DCE0', metal: '#C9B8F2', glass: '#D3C8FF' }),
    danger_alarm: P('urgency: ember red over wine, used for one beat only', {
      wall: '#E3685F', wallDot: '#EE857B', dado: '#8A2A45', dadoHi: '#A23955', band: '#FFD9CF', bandLine: '#EBA99F', skirt: '#5E172D',
      floor: '#6B3140', floor2: '#5A2635', wood: '#9C5A3C', woodDark: '#6A3824', cabinet: '#FFE6DF', fabric: '#D9303F', fabric2: '#FFBE33',
      accent: '#D9303F', accent2: '#FFBE33', accent3: '#2A2440' }),
    sunset_treehouse: P('golden hour friendship: dusk mauve over plum shade, honey wood keeps it warm', {
      wall: '#C98DC6', wallDot: '#DCA9D9', dado: '#6E4A7E', dadoHi: '#855D96', band: '#D99255', bandLine: '#B4713C', skirt: '#4E325C',
      floor: '#C07D4F', floor2: '#AE6E43', wood: '#C07F46', woodDark: '#834F29', cabinet: '#E3A872', fabric: '#FF5F8A', fabric2: '#46B8F0',
      accent: '#FFD94F', accent2: '#FF5F8A', accent3: '#59C79A' }),
    garden_day: P('outdoors and freedom: sky and leaf', {
      outdoor: true,
      wall: '#8FD2FF', wallDot: '#B4E2FF', dado: '#66C146', dadoHi: '#7AD458', band: '#7AD458', bandLine: '#55A83A', skirt: '#3F8E2E',
      floor: '#72C24E', floor2: '#63B043', wood: '#BC7F47', woodDark: '#865428', cabinet: '#FFF8EA', fabric: '#FF628A', fabric2: '#FFD04A',
      accent: '#FF5566', accent2: '#FFD04A', accent3: '#A984F5' }),
  };

  const resolve0 = V15.resolve;
  V15.resolve = spec => {
    if (!V17.on(spec) || !V17.PALETTES[spec.palette]) return resolve0(spec);
    const saved = V15.PALETTES[spec.palette];
    V15.PALETTES[spec.palette] = V17.PALETTES[spec.palette];
    try {
      const out = resolve0(spec);
      out.env = spec.env || { sat: 1.02, contrast: 1.09, bright: 1 };
      return out;
    } finally { V15.PALETTES[spec.palette] = saved; }
  };

  // ---------------------------------------------------------------- cel-shaded box with a tinted outline
  const tint = col => (typeof col === 'string' && col[0] === '#') ? mixc(col, '#1E0F22', .8) : INK;
  const box0 = V15.box;
  V15.box = (c, x, y, w, h, col, o = {}) => {
    if (!V17.active || typeof col !== 'string' || col[0] !== '#') return box0(c, x, y, w, h, col, o);
    if (w <= 0 || h <= 0) return;
    const r = o.r ?? 10 * U, lw = o.lw ?? V15.LW;
    rrect(c, x, y, w, h, r);
    if (o.flat) c.fillStyle = col;
    else { const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, lighten(col, .12)); g.addColorStop(.45, col); g.addColorStop(1, darken(col, .1)); c.fillStyle = g; }
    c.fill();
    if (!o.flat && w > 22 * U && h > 22 * U) {
      c.save(); c.clip();
      c.fillStyle = rgba(SH, .15); c.fillRect(x + w - Math.min(w * .13, 30 * U), y, w, h);           // shade side
      c.fillStyle = rgba(SH, .13); c.fillRect(x, y + h - Math.min(h * .13, 24 * U), w, h);            // shade underside
      c.fillStyle = 'rgba(255,255,255,.34)'; c.fillRect(x, y, w, Math.min(h * .07, 9 * U));           // top light
      if (o.shine !== false && w > 90 * U && h > 70 * U) { c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.moveTo(x + w * .08, y); c.lineTo(x + w * .26, y); c.lineTo(x + w * .08, y + Math.min(h, w * .5)); c.lineTo(x - w * .1, y + Math.min(h, w * .5)); c.closePath(); c.fill(); }
      c.restore();
    }
    if (lw) { rrect(c, x, y, w, h, r); c.lineWidth = lw; c.strokeStyle = tint(col); c.lineJoin = 'round'; c.stroke(); }
  };

  // ---------------------------------------------------------------- soft shadow behind a wall object
  const SHADOWED = new Set(['v_window', 'v_poster', 'v_sign', 'v_board', 'v_cabinets', 'v_tv', 'v_clock']);
  const wallShadow = (c, it, x, y) => {
    if (!SHADOWED.has(it.part)) return;
    const d = PARTS.sizeOf(it.part) || [200, 200], w = (it.w ?? d[0]) * U, h = (it.h ?? (it.part === 'v_clock' ? (it.w ?? d[0]) : d[1])) * U;
    if (!(w > 0 && h > 0)) return;
    for (let i = 0; i < 4; i++) {
      const grow = (i * 7 - 6) * U;
      rrect(c, x - w / 2 + 16 * U - grow, y - h / 2 + 22 * U - grow, w + grow * 2, h + grow * 2, it.part === 'v_clock' ? w : 26 * U);
      c.fillStyle = rgba(SH, .06); c.fill();
    }
  };

  // ---------------------------------------------------------------- the wall
  const motif = (c, kind, x0, x1, y0, y1, col) => {
    const step = 150 * U;
    c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip(); c.fillStyle = col; c.strokeStyle = col;
    if (kind === 'stripes') {
      for (let x = CX - Math.ceil((CX - x0) / step) * step; x < x1; x += step) { c.fillRect(x, y0, step * .42, y1 - y0); c.fillRect(x + step * .55, y0, 7 * U, y1 - y0); }
    } else {
      for (let j = 0, y = y1 - step * .6; y > y0; y -= step * .82, j++) for (let x = CX - Math.ceil((CX - x0) / step) * step + (j % 2) * step / 2; x < x1; x += step) {
        if (kind === 'stars') { K.sparkle(c, x, y, 17 * U, col, 1); }
        else if (kind === 'hearts') { c.beginPath(); K.heartPath(c, x, y, 13 * U); c.fill(); }
        else if (kind === 'plain') { continue; }
        else { for (let k = 0; k < 4; k++) { circle(c, x + Math.cos(k * TAU / 4) * 9 * U, y + Math.sin(k * TAU / 4) * 9 * U, 6 * U); c.fill(); } }
      }
      if (kind === 'plain') for (let x = CX - Math.ceil((CX - x0) / (210 * U)) * 210 * U; x < x1; x += 210 * U) c.fillRect(x, y0, 6 * U, y1 - y0);
    }
    c.restore();
  };
  // outdoors: sky, clouds, far hills and a hedge instead of wall, cornice and baseboard
  const paintSky = (c, Pl, x0, x1, top, wb) => {
    const g = c.createLinearGradient(0, wb - 1400 * U, 0, wb); g.addColorStop(0, darken(Pl.wall, .12)); g.addColorStop(1, lighten(Pl.wall, .45));
    c.fillStyle = g; c.fillRect(x0, top, x1 - x0, wb - top);
    for (const [cx, cy, r] of [[-360, 1060, 74], [240, 900, 92], [520, 1150, 60], [-90, 760, 52]]) {
      const x = CX + cx * U, y = wb - cy * U, k = r * U; c.fillStyle = 'rgba(255,255,255,.92)';
      for (const [dx, dy, rr] of [[-1, .15, .75], [0, -.25, 1], [1, .15, .7], [0, .3, .9]]) { circle(c, x + dx * k, y + dy * k, rr * k); c.fill(); }
    }
    for (const [dx, r, col] of [[-420, 620, '#A9DE8A'], [330, 700, '#93D173']]) { ellipse(c, CX + dx * U, wb + 30 * U, r * U, 360 * U); c.fillStyle = col; c.fill(); }
    for (let x = CX - Math.ceil((CX - x0) / (120 * U)) * 120 * U, i = 0; x < x1 + 120 * U; x += 120 * U, i++) {
      circle(c, x, wb - (60 + 34 * hash1(i * 3.3)) * U, 92 * U); fillStroke(c, i % 2 ? Pl.dado : Pl.dadoHi, V15.LW2, tint(Pl.dado));
    }
    c.fillStyle = Pl.dado; c.fillRect(x0, wb - 60 * U, x1 - x0, 60 * U);
  };
  const paintWall = (c, sp, Pl, V, wb) => {
    const x0 = V.x0 - 60 * U, x1 = V.x1 + 60 * U, top = Math.min(V.y0 - 80 * U, wb - 1500 * U);
    if (Pl.outdoor) return paintSky(c, Pl, x0, x1, top, wb);
    const wcol = (sp.wall && sp.wall.color) || Pl.wall, dado = Pl.dado || darken(wcol, .35), dadoHi = Pl.dadoHi || lighten(dado, .12);
    const g = c.createLinearGradient(0, wb - 1400 * U, 0, wb);
    g.addColorStop(0, darken(wcol, .17)); g.addColorStop(.42, wcol); g.addColorStop(.82, lighten(wcol, .1)); g.addColorStop(1, wcol);
    c.fillStyle = g; c.fillRect(x0, top, x1 - x0, wb - top);
    motif(c, (sp.wall && sp.wall.pattern) || 'dots', x0, x1, wb - 1260 * U, wb, rgba(Pl.wallDot || lighten(wcol, .2), .7));
    // cornice
    c.fillStyle = Pl.trim; c.fillRect(x0, wb - 1290 * U, x1 - x0, 30 * U);
    c.fillStyle = rgba(SH, .22); c.fillRect(x0, wb - 1260 * U, x1 - x0, 14 * U);
    seg(c, x0, wb - 1290 * U, x1, wb - 1290 * U, V15.LW2, tint(wcol));
    const band = sp.band || {};
    if (band.kind === 'tile') {
      const h = (band.h ?? 300) * U, y0 = wb - h - 30 * U, ts = 78 * U;
      c.fillStyle = band.color || Pl.band; c.fillRect(x0, y0, x1 - x0, h);
      for (let j = 0, y = y0; y < wb - 30 * U; y += ts * .62, j++) for (let x = CX - Math.ceil((CX - x0) / ts) * ts + (j % 2) * ts / 2; x < x1; x += ts) {
        if (hash1(j * 13 + Math.round(x / ts)) > .82) { c.fillStyle = rgba(Pl.wallDot, .85); c.fillRect(x, y, ts, ts * .62); }
        c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x + 8 * U, y + 7 * U, ts * .36, 6 * U);
        c.strokeStyle = Pl.bandLine; c.lineWidth = 2.6 * U; c.strokeRect(x, y, ts, ts * .62);
      }
      c.fillStyle = dado; c.fillRect(x0, y0 - 24 * U, x1 - x0, 24 * U); seg(c, x0, y0 - 24 * U, x1, y0 - 24 * U, V15.LW2, tint(dado));
      c.fillStyle = rgba(SH, .2); c.fillRect(x0, y0, x1 - x0, 14 * U);
    } else {
      const dh = Math.min(420, band.h ?? 310) * U, y0 = wb - dh;
      const dg = c.createLinearGradient(0, y0, 0, wb); dg.addColorStop(0, dadoHi); dg.addColorStop(1, dado);
      c.fillStyle = dg; c.fillRect(x0, y0, x1 - x0, dh);
      const pw = 250 * U;
      for (let x = CX - Math.ceil((CX - x0) / pw) * pw + 22 * U; x < x1; x += pw) {
        const ix = x, iy = y0 + 62 * U, iw = pw - 44 * U, ih = dh - 128 * U;
        if (ih < 30 * U) break;
        c.fillStyle = rgba(SH, .2); rrect(c, ix, iy, iw, ih, 16 * U); c.fill();
        c.fillStyle = 'rgba(255,255,255,.2)'; rrect(c, ix + 7 * U, iy + 8 * U, iw - 7 * U, ih - 8 * U, 14 * U); c.fill();
        c.fillStyle = mixc(dado, dadoHi, .55); rrect(c, ix + 9 * U, iy + 10 * U, iw - 18 * U, ih - 20 * U, 12 * U); c.fill();
      }
      // chair rail with its own shadow
      c.fillStyle = rgba(SH, .2); c.fillRect(x0, y0 + 16 * U, x1 - x0, 14 * U);
      c.fillStyle = Pl.trim; c.fillRect(x0, y0 - 14 * U, x1 - x0, 30 * U);
      c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x0, y0 - 11 * U, x1 - x0, 6 * U);
      seg(c, x0, y0 - 14 * U, x1, y0 - 14 * U, V15.LW2, tint(dado)); seg(c, x0, y0 + 16 * U, x1, y0 + 16 * U, V15.LW2, tint(dado));
    }
    // baseboard
    c.fillStyle = Pl.skirt; c.fillRect(x0, wb - 40 * U, x1 - x0, 40 * U);
    c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(x0, wb - 36 * U, x1 - x0, 5 * U);
    seg(c, x0, wb - 40 * U, x1, wb - 40 * U, V15.LW2, tint(Pl.skirt));
  };
  const paintWallLight = (c, sp, wb, V) => {
    const L = sp.light || {};
    if (L.window) K.glow(c, CX + L.window[0] * U, wb - (L.window[1] ?? 700) * U, (L.r || 640) * U, L.color || '#FFF1C4', (L.a ?? .4) * .8, 'screen');
    else K.glow(c, CX - 120 * U, wb - 820 * U, 700 * U, '#FFF1C4', .2, 'screen');
    if (sp._pal && sp._pal.outdoor) return;                        // no corners in the open air
    const half = (sp.width ?? 1400) * U / 2;
    for (const s of [-1, 1]) {                                   // corner shade: the room is a box, not a sheet
      const edge = CX + s * half, g = c.createLinearGradient(edge, 0, edge - s * 420 * U, 0);
      g.addColorStop(0, rgba(SH, .24)); g.addColorStop(1, rgba(SH, 0));
      c.fillStyle = g; c.fillRect(s < 0 ? V.x0 - 60 * U : edge - 420 * U, V.y0 - 80 * U, s < 0 ? edge + 420 * U - (V.x0 - 60 * U) : V.x1 + 60 * U - (edge - 420 * U), wb - V.y0 + 80 * U);
    }
    const g = c.createLinearGradient(0, wb - 130 * U, 0, wb); g.addColorStop(0, rgba(SH, 0)); g.addColorStop(1, rgba(SH, .2));
    c.fillStyle = g; c.fillRect(V.x0 - 60 * U, wb - 130 * U, V.x1 - V.x0 + 120 * U, 130 * U);
  };

  // ---------------------------------------------------------------- the floor in perspective
  const paintFloor = (c, sp, Pl, cam, wb, rugOn) => {
    const G = K.plane(cam, { y0: wb, p0: K.PW, y1: FLOOR, p1: 1, k0: .5, k1: 1 });
    const fl = sp.floor || {}, col = fl.color || Pl.floor, col2 = fl.color2 || Pl.floor2, vm = G.vmax + .6;
    const checker = fl.kind === 'checker' || fl.kind === 'tile' || (Pl.floorKind === 'checker' && fl.kind !== 'plank');
    const u0 = CX - 2.2 * W, u1 = CX + 2.2 * W;
    SCREEN(c); c.save(); c.lineJoin = 'round';
    c.beginPath(); K.quadF(c, G, u0, 0, u1, vm); c.fillStyle = col; c.fill();
    if (Pl.outdoor) {                                             // mown lawn: stripes and grass tufts
      for (let j = 0, v = 0; v < vm; v += .3, j++) { c.beginPath(); K.quadF(c, G, u0, v, u1, Math.min(vm, v + .3)); c.fillStyle = j % 2 ? col : col2; c.fill(); }
      for (let i = 0; i < 90; i++) { const p = G(CX + (hash1(i * 1.7) - .5) * 1500 * U, hash1(i * 4.1) * vm), k = 9 * U * (p[2] || 1); c.beginPath(); c.moveTo(p[0] - k, p[1]); c.lineTo(p[0] - k * .3, p[1] - k * 1.3); c.lineTo(p[0], p[1]); c.lineTo(p[0] + k * .5, p[1] - k * 1.6); c.lineTo(p[0] + k, p[1]); c.lineWidth = 3 * U; c.strokeStyle = rgba(SH, .3); c.stroke(); }
    } else if (checker) {
      const du = 190 * U, dv = .34;
      c.beginPath();
      for (let j = 0, v = 0; v < vm; v += dv, j++) for (let i = -14; i < 14; i++) if ((i + j) & 1) K.quadF(c, G, CX + i * du, v, CX + (i + 1) * du, Math.min(vm, v + dv));
      c.fillStyle = col2; c.fill();
      c.beginPath();
      for (let i = -14; i <= 14; i++) { const a = G(CX + i * du, 0), b = G(CX + i * du, vm); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }
      for (let v = 0; v < vm; v += dv) { const a = G(u0, v), b = G(u1, v); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }
      c.lineWidth = 3 * U; c.strokeStyle = rgba(SH, .28); c.stroke();
    } else {
      const du = 150 * U, n = Math.ceil((u1 - u0) / du / 2);
      for (let i = -n; i < n; i++) {
        const a = CX + i * du, shade = hash1(i * 5.3 + 2);
        c.beginPath(); K.quadF(c, G, a, 0, a + du, vm);
        c.fillStyle = shade > .66 ? lighten(col, .07) : shade > .33 ? col : col2; c.fill();
        for (let v = hash1(i * 9.1) * .5; v < vm; v += .5 + hash1(i * 3.7) * .25) {           // board joints
          const p = G(a, v), q = G(a + du, v); seg(c, p[0], p[1], q[0], q[1], 3 * U, rgba(SH, .34));
          const h = G(a + 8 * U, v + .022), k = G(a + du - 8 * U, v + .022); seg(c, h[0], h[1], k[0], k[1], 2 * U, 'rgba(255,255,255,.22)');
        }
        const p = G(a, 0), q = G(a, vm); seg(c, p[0], p[1], q[0], q[1], 3.2 * U, rgba(SH, .42));
      }
    }
    c.beginPath(); K.quadF(c, G, u0, 0, u1, vm); c.clip();
    const A = G(CX, 0), B = G(CX, .55), N = G(CX, vm);
    let g = c.createLinearGradient(0, A[1], 0, B[1]); g.addColorStop(0, rgba(SH, .42)); g.addColorStop(1, rgba(SH, 0));
    c.fillStyle = g; c.fillRect(0, A[1], W, B[1] - A[1]);
    g = c.createLinearGradient(0, B[1], 0, Math.max(B[1] + 1, Math.min(N[1], H * 1.05))); g.addColorStop(0, rgba(SH, 0)); g.addColorStop(1, rgba(SH, .14));
    c.fillStyle = g; c.fillRect(0, B[1], W, H * 2);
    const L = sp.light || {}, lp = G(CX + ((L.window && L.window[0]) || -100) * U * .6, .62);
    K.glow(c, lp[0], lp[1], 520 * U * (lp[2] || 1), L.color || '#FFE7B0', .3, 'screen');
    c.restore();
    if (sp.rug && rugOn) {
      const R = sp.rug, rc = R.color || Pl.accent, ru = (R.w || 420) * U, rv = R.d ?? .4, ux = CX + (R.x || 0) * U, v = R.v ?? .72;
      const ring = (k, fill, lw, stroke, dy = 0) => {
        c.beginPath();
        for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU, p = G(ux + Math.cos(a) * ru * k, v + Math.sin(a) * rv * k); i ? c.lineTo(p[0], p[1] + dy) : c.moveTo(p[0], p[1] + dy); }
        c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
      };
      SCREEN(c);
      ring(1.04, rgba(SH, .24), 0, null, 14 * U);
      ring(1, rc, V15.LW2, tint(rc)); ring(.84, null, 9 * U, Pl.trim); ring(.68, lighten(rc, .18), 0); ring(.4, null, 6 * U, darken(rc, .12));
      for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, p = G(ux + Math.cos(a) * ru * .92, v + Math.sin(a) * rv * .92); circle(c, p[0], p[1], 4.5 * U * (p[2] || 1)); c.fillStyle = Pl.accent2; c.fill(); }
    }
  };

  // ---------------------------------------------------------------- front pieces as real furniture
  // The top surface stays at base - h (hero objects and v_items rest there). Below it: a body, legs, open floor.
  const BIG = new Set(['v_bed', 'v_counter', 'v_table', 'v_dresser', 'v_desk']);
  V17.frontPiece = (c, R, it, x, yB, w, h, Pl) => {
    const top = yB - h, wd = Math.min(w, (it.part === 'v_bed' ? 720 : 940) * U), x0 = x - wd / 2, bodyH = 215 * U, legH = 62 * U, bottom = top + bodyH, ground = bottom + legH;
    const base = it.cloth || it.color || (it.part === 'v_bed' ? Pl.fabric2 : it.part === 'v_counter' ? Pl.cabinet : Pl.wood);
    const wood = it.part === 'v_bed' ? (it.frame || Pl.wood) : it.part === 'v_counter' ? (it.top || Pl.wood) : Pl.wood;
    K.shadow(c, x, ground + 8 * U, wd * .6, 44 * U, .42);
    // legs
    for (const lx of [x0 + 34 * U, x0 + wd - 70 * U, x0 + wd * .3, x0 + wd * .7 - 36 * U]) V15.box(c, lx, bottom - 14 * U, 36 * U, legH + 14 * U, darken(wood, .22), { r: 9 * U, lw: V15.LW2, shine: false });
    if (it.part === 'v_bed') {
      V15.box(c, x0 + 12 * U, top + 40 * U, wd - 24 * U, bodyH - 36 * U, wood, { r: 46 * U, shine: false });
      c.beginPath(); K.heartPath(c, x, top + bodyH - 44 * U, 24 * U); fillStroke(c, lighten(wood, .2), V15.LW3, tint(wood));
      // the quilt drapes over the footboard: patchwork squares with a soft wavy hem, the one thing that says "bed"
      const qc = it.colors || [base, lighten(Pl.accent2, .35), Pl.accent, lighten(Pl.fabric, .3), '#FFF7E8'], s = 96 * U, hem = top + 122 * U;
      const quilt = () => {
        c.beginPath(); c.moveTo(x0 + 2 * U, top + 30 * U); c.quadraticCurveTo(x0 + 2 * U, top, x0 + 40 * U, top);
        c.lineTo(x0 + wd - 40 * U, top); c.quadraticCurveTo(x0 + wd - 2 * U, top, x0 + wd - 2 * U, top + 30 * U); c.lineTo(x0 + wd + 12 * U, hem);
        const n = 5, sw = (wd + 24 * U) / n; for (let i = 0; i < n; i++) { const a = x0 + wd + 12 * U - i * sw; c.quadraticCurveTo(a - sw / 2, hem + (i % 2 ? 24 : 54) * U, a - sw, hem); }
        c.closePath();
      };
      c.save(); c.translate(0, 16 * U); quilt(); c.fillStyle = rgba(SH, .28); c.fill(); c.restore();
      c.save(); quilt(); c.clip();
      for (let i = -1; i * s < wd + s; i++) for (let j = 0; j < 2; j++) {
        const qx = x0 + i * s + j * s * .5, qy = top + j * 92 * U;
        c.fillStyle = (i + j) & 1 ? base : darken(qc[((i + 7) * 2 + j * 3) % qc.length], .08); c.fillRect(qx, qy, s, 92 * U);
        c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); if ((i + j) & 1) K.starPath(c, qx + s / 2, qy + 46 * U, 13 * U, .45, 0); else K.heartPath(c, qx + s / 2, qy + 46 * U, 11 * U); c.fill();
        c.strokeStyle = rgba(SH, .34); c.lineWidth = 3 * U; c.setLineDash([9 * U, 8 * U]); c.strokeRect(qx + 6 * U, qy + 6 * U, s - 12 * U, 80 * U); c.setLineDash([]);
      }
      for (let i = 0; i < 5; i++) { const fw = wd / 5, fx = x0 + i * fw, g = c.createLinearGradient(fx, 0, fx + fw, 0); g.addColorStop(0, rgba(SH, .2)); g.addColorStop(.45, 'rgba(255,255,255,.2)'); g.addColorStop(1, rgba(SH, .2)); c.fillStyle = g; c.fillRect(fx, top, fw, 190 * U); }
      c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x0, top, wd, 16 * U); c.restore();
      quilt(); c.lineWidth = V15.LW; c.strokeStyle = tint(base); c.lineJoin = 'round'; c.stroke();
      for (const ex of [x0 - 4 * U, x0 + wd + 4 * U]) { V15.box(c, ex - 30 * U, top - 20 * U, 60 * U, bodyH + 44 * U, wood, { r: 24 * U, shine: false }); circle(c, ex, top - 34 * U, 34 * U); fillStroke(c, lighten(wood, .14), V15.LW, tint(wood)); circle(c, ex - 11 * U, top - 45 * U, 8 * U); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill(); }
    } else if (it.cloth) {
      V15.box(c, x0 - 16 * U, top, wd + 32 * U, 36 * U, wood, { r: 14 * U, shine: false });
      const hem = top + bodyH - 34 * U, hemPath = () => { c.beginPath(); c.moveTo(x0, top + 30 * U); c.lineTo(x0 + wd, top + 30 * U); c.lineTo(x0 + wd + 8 * U, hem); const n = Math.round(wd / (94 * U)), sw = (wd + 16 * U) / n; for (let i = 0; i < n; i++) { const a = x0 + wd + 8 * U - i * sw; c.quadraticCurveTo(a - sw / 2, hem + 46 * U, a - sw, hem); } c.closePath(); };
      hemPath(); c.fillStyle = base; c.fill(); c.save(); hemPath(); c.clip();
      if (it.pattern === 'gingham') K.gingham(c, x0 - 20 * U, top, wd + 40 * U, bodyH + 40 * U, it.check || Pl.fabric2, 36 * U, .42);
      else { c.fillStyle = rgba(it.check || Pl.accent, .75); for (let j = 0, yy = top + 74 * U; yy < hem + 30 * U; yy += 56 * U, j++) for (let xx = x0 + (j % 2) * 32 * U; xx < x0 + wd; xx += 64 * U) { circle(c, xx, yy, 9 * U); c.fill(); } }
      for (let fx = x0; fx < x0 + wd; fx += 150 * U) { const g = c.createLinearGradient(fx, 0, fx + 150 * U, 0); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(.55, rgba(SH, .22)); g.addColorStop(1, 'rgba(255,255,255,.1)'); c.fillStyle = g; c.fillRect(fx, top + 30 * U, 150 * U, bodyH); }
      c.fillStyle = rgba(SH, .26); c.fillRect(x0 - 10 * U, top + 36 * U, wd + 20 * U, 20 * U); c.restore();
      hemPath(); c.lineWidth = V15.LW; c.strokeStyle = tint(base); c.stroke();
    } else {
      const th = 38 * U;
      V15.box(c, x0, top + th - 6 * U, wd, bodyH - th + 6 * U, base, { r: 14 * U, shine: false });
      const n = it.doors ? Math.min(4, it.doors) : it.part === 'v_counter' ? 4 : 3, dw = (wd - 28 * U) / n;
      for (let i = 0; i < n; i++) {
        const dx = x0 + 14 * U + i * dw;
        V15.box(c, dx + 7 * U, top + th + 12 * U, dw - 14 * U, 46 * U, lighten(base, .06), { r: 9 * U, lw: V15.LW2, shine: false });
        V15.knob(c, dx + dw / 2, top + th + 35 * U, 8 * U, Pl.accent2);
        V15.box(c, dx + 7 * U, top + th + 70 * U, dw - 14 * U, bodyH - th - 86 * U, lighten(base, .03), { r: 9 * U, lw: V15.LW2, shine: false });
        rrect(c, dx + 26 * U, top + th + 89 * U, dw - 52 * U, Math.max(8 * U, bodyH - th - 124 * U), 10 * U); c.lineWidth = 4 * U; c.strokeStyle = rgba(SH, .22); c.stroke();
      }
      V15.box(c, x0 - 20 * U, top, wd + 40 * U, th, wood, { r: 13 * U, shine: false });
      c.fillStyle = rgba(SH, .24); c.fillRect(x0, top + th, wd, 12 * U);
    }
  };

  // ---------------------------------------------------------------- corner leaves in front (depth), wide shots only
  const corners = (c, R, Pl) => {
    for (const [s, col] of [[-1, '#2F8A55'], [1, '#27794C']]) {
      const x = CX + s * 560 * U, y = FLOOR + 330 * U;
      V15.leaves(c, x, y - 110 * U, 260 * U, col, R.t, 11 + s, 'tall');
      V15.box(c, x - 80 * U, y - 120 * U, 160 * U, 180 * U, s < 0 ? Pl.accent : Pl.accent2, { r: 26 * U });
    }
  };
  // the last grade: centre first, edges and floor a little deeper (also keeps the caption readable)
  V17.grade = c => {
    if (HIDE('set')) return;
    c.save(); SCREEN(c);
    let g = c.createRadialGradient(W / 2, H * .44, Math.min(W, H) * .42, W / 2, H * .5, Math.max(W, H) * .72);
    g.addColorStop(0, rgba(SH, 0)); g.addColorStop(1, rgba(SH, .18)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createLinearGradient(0, H * .74, 0, H); g.addColorStop(0, rgba(SH, 0)); g.addColorStop(1, rgba(SH, .12)); c.fillStyle = g; c.fillRect(0, H * .74, W, H * .26);
    c.restore();
  };

  // ---------------------------------------------------------------- the room painter
  const buf = {};
  const canvas = key => { if (!buf[key]) { buf[key] = document.createElement('canvas'); buf[key].width = W; buf[key].height = H; } const x = buf[key].getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.filter = 'none'; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); return buf[key]; };
  const lit = fn => (...a) => { const was = V17.active; V17.active = true; try { return fn(...a); } finally { V17.active = was; } };
  // soft round lights, only behind close shots: they give the blurred wall depth
  const bokeh = (c, t, k) => {
    if (HIDE('set')) return;
    c.save(); SCREEN(c); c.globalCompositeOperation = 'screen';
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1, x = W / 2 + side * W * (.24 + .26 * hash1(i * 3.1)), y = H * (.06 + .6 * hash1(i * 7.7)) + Math.sin(t * .6 + i) * 10 * U, r = (26 + 52 * hash1(i * 2.3)) * U;
      const g = c.createRadialGradient(x, y, r * .5, x, y, r); g.addColorStop(0, `rgba(255,236,190,${.2 * k})`); g.addColorStop(1, 'rgba(255,236,190,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.restore();
  };
  const room0 = V15.room;
  const paintRoom = (ctx, cam, t, sp) => {
    const Pl = sp._pal || V17.PALETTES[sp.palette] || V17.PALETTES.cozy_living; V15._cur = Pl;
    const wb = FLOOR - 240 * U, zY = z => lerp(wb + 40 * U, FLOOR - 12 * U, clamp(z ?? .5));
    const spots = { hero: [CX, FLOOR], center: [CX, FLOOR], left: [CX - 260 * U, FLOOR], right: [CX + 260 * U, FLOOR], back: [CX, zY(.35)], c: [CX, FLOOR], l: [CX - 260 * U, FLOOR], r: [CX + 260 * U, FLOOR] };
    for (const [k, v] of Object.entries(sp.spots || {})) spots[k] = [CX + (v[0] || 0) * U, v[1] === undefined ? FLOOR : zY(v[1])];
    const S = {
      spots, messKind: sp.mess || 'toys',
      wall: { col: Pl.wall, pattern: 'plain', wain: false, skirt: { h: 1, col: Pl.skirt }, crown: false, scallop: false, seams: false, sheen: false },
      floor: { kind: 'plain', col: Pl.floor, col2: Pl.floor2 },
      back: lit((c, R, V) => {
        applyCam(c, cam, K.PW);
        if (HIDE('set')) return;
        paintWall(c, sp, Pl, V, wb);
        paintWallLight(c, sp, wb, V);
        for (const it of sp.back || []) {
          const x = CX + (it.x || 0) * U, y = PARTS.isWall(it.part) ? wb - (it.y ?? 420) * U : wb - (it.y || 0) * U;
          if (PARTS.isWall(it.part)) wallShadow(c, it, x, y);
          PARTS.draw(c, R, it, x, y);
        }
        for (const gl of sp.glow || []) K.glow(c, CX + (gl.x || 0) * U, wb - (gl.y || 500) * U, (gl.r || 400) * U, gl.color || '#FFE9A8', gl.a ?? .4);
      }),
      floorFx: lit((c, F, R) => { if (!HIDE('set')) paintFloor(c, sp, Pl, cam, wb, true); }),
      main: lit((c, R) => { applyCam(c, cam, 1); if (HIDE('set')) return; for (const it of (sp.mid || []).slice().sort((a, b) => (a.z ?? .5) - (b.z ?? .5))) { const x = CX + (it.x || 0) * U, y = zY(it.z), d = PARTS.sizeOf(it.part) || [200, 0]; K.shadow(c, x + 20 * U, y + 4 * U, (it.w ?? d[0] ?? 200) * U * .7, 34 * U, .34); PARTS.draw(c, R, it, x, y); } }),
      fg: [],
    };
    const sink = sp.frontSink || 0;
    if ((sp.front || []).length) S.fg.push([1, lit((c, R) => {
      if (HIDE('front') || HIDE('set')) return;
      for (const it of sp.front) {
        const x = CX + (it.x || 0) * U, y = FLOOR + (it.dy ?? 40) * U + sink, d = PARTS.sizeOf(it.part) || [0, 0], w = (it.w ?? d[0]), h = (it.h ?? d[1]);
        if (BIG.has(it.part) && w >= 600 && h > 0) V17.frontPiece(c, R, it, x, y, w * U, h * U, Pl);
        else PARTS.draw(c, R, it, x, y);
      }
    })]);
    for (const it of sp.foreground || []) S.fg.push([it.p || 1.45, lit((c, R) => { if (HIDE('fg') || HIDE('set')) return; PARTS.draw(c, R, it, CX + (it.x || 0) * U, FLOOR + (it.dy ?? 330) * U); })]);
    if (!(sp.foreground || []).length && (cam.z || 1) < 1.3) S.fg.push([1.12, lit((c, R) => { if (HIDE('fg') || HIDE('set')) return; corners(c, R, Pl); })]);
    const out = SETKIT._interior(ctx, cam, t, Object.assign({ time: sp.time, fg: sp.fg }, sp.setO || {}), S);
    const fg0 = out.fg;
    out.fg = c => { fg0(c); V17.grade(c); };
    return out;
  };
  V15.room = (ctx, cam, t, sp) => {
    if (!V17.on(sp)) return room0(ctx, cam, t, sp);
    // close shots: the room goes soft so the face reads first (depth of field)
    const k = clamp(((cam.z || 1) - 1.7) / .9);
    if (k <= 0) return paintRoom(ctx, cam, t, sp);
    const cv = canvas('dof'), bx = cv.getContext('2d');
    const out = paintRoom(bx, cam, t, sp);
    ctx.save(); SCREEN(ctx); ctx.drawImage(cv, 0, 0);
    ctx.filter = `blur(${(7 * k * U).toFixed(2)}px)`; ctx.drawImage(cv, 0, 0); ctx.filter = 'none'; ctx.restore();
    bokeh(ctx, t, k);
    return out;
  };

  // ---------------------------------------------------------------- abstract backdrops keep the room behind them
  const cache = {};
  const softRoom = id => {
    if (cache[id]) return cache[id];
    const sp = SCENEKIT.specs[id]; if (!sp || !V17.on(sp)) return null;
    const a = document.createElement('canvas'); a.width = W; a.height = H;
    const ax = a.getContext('2d'), cam = CAM.base({ x: CX, y: CY - 40 * U, z: 1.45 });
    paintRoom(ax, cam, 0, Object.assign({}, sp, { front: [] }));
    const b = document.createElement('canvas'); b.width = W; b.height = H;
    const bx = b.getContext('2d'); bx.filter = `blur(${14 * U}px)`; bx.drawImage(a, -30 * U, -54 * U, W + 60 * U, H + 108 * U); bx.filter = 'none';
    cache[id] = b; return b;
  };
  const backdrop0 = SETS.backdrop;
  SETS.backdrop = (ctx, cam, t, o = {}) => {
    const res = backdrop0(ctx, cam, t, o);
    if (!planOn() || !o.behind || o.polish === false) return res;
    const room = softRoom(o.behind); if (!room) return res;
    const [a, b] = o.colors || ['#7A3CFF', '#3B1CA8'];
    ctx.save(); SCREEN(ctx);
    ctx.globalAlpha = .46; ctx.drawImage(room, 0, 0); ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(W / 2, H * .42, W * .2, W / 2, H * .46, H * .66);
    g.addColorStop(0, rgba(lighten(a, .2), 0)); g.addColorStop(1, rgba(darken(b, .3), .55)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    return res;
  };

  // ---------------------------------------------------------------- built-in game places get the same last grade
  const register0 = SCENEKIT.register;
  SCENEKIT.register = spec => {
    const fn = register0(spec);
    if (!planOn() || !spec || spec.kind !== 'base' || spec.polish === false) return fn;
    SETS[spec.id] = (ctx, cam, t, o = {}) => { const res = fn(ctx, cam, t, o) || {}; const fg0 = res.fg; res.fg = c => { if (fg0) fg0(c); V17.grade(c); }; return res; };
    return SETS[spec.id];
  };
})();
