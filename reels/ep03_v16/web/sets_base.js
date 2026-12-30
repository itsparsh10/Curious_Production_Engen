// =====================================================================================
//  sets_base.js · SETKIT: shared helpers for the set builders (sets_home.js, sets_world.js)
//  Unless a helper takes `cam`, it draws in the CURRENT transform (world units, see CONTRACT.md).
//  Helpers that take `cam` call applyCam themselves. Everything is a pure function of its args.
//  Common option keys on props:
//    b     block amount 0..1 (the Roblox look: square corners, toy primaries, studs)
//    t     time in s (sway, flicker),  seed  variation
//  The render context R = SETKIT.ctx(cam, t, o) carries time-of-day, blockify wave, damage, mess.
// =====================================================================================
var SETS = window.SETS = window.SETS || {};
var SETKIT = window.SETKIT = window.SETKIT || {};
(function () {
  'use strict';
  const K = SETKIT;
  const L1 = 4.5 * U, L2 = 3.2 * U, L3 = 2.2 * U;
  K.LW = L1; K.LW2 = L2; K.LW3 = L3;
  K.PW = .85;                                  // default back-wall depth

  // ---------------------------------------------------------------- colour
  function _b_hsl(hex) {
    const [r, g, b] = hex2rgb(hex).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0; const l = (mx + mn) / 2;
    if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    return [h * 360, s, l];
  }
  function _b_fromHsl(h, s, l) {
    h = (((h % 360) + 360) % 360) / 360;
    const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = t => { t = (t % 1 + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return rgb2hex(f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255);
  }
  K.hsl = _b_hsl; K.fromHsl = _b_fromHsl;
  // candy-pastel toy-block palette the blockify look snaps to (Patch Park blocks): [hue, colour]
  const _b_CANDY = [[0, '#F08473'], [22, '#F09D73'], [45, '#F0DA6C'], [100, '#8ADB58'], [165, '#5CDBCC'], [200, '#59B5EB'], [228, '#7896F0'], [265, '#A481F0'], [310, '#E887D5'], [345, '#ED85AF']];
  const _b_pm = new Map();
  function _b_prim(c) {
    let v = _b_pm.get(c); if (v) return v;
    const [h, s, l] = _b_hsl(c);
    if (s < .12) v = l > .82 ? '#FFF8EE' : l > .55 ? '#AAA0C3' : l > .3 ? '#7F77AA' : '#564F86';
    else if (l > .93) v = '#FFF8EE';
    else {
      let hh = _b_CANDY[0][1], bd = 999;
      for (const [x, col] of _b_CANDY) { const d = Math.min(Math.abs(x - h), 360 - Math.abs(x - h)); if (d < bd) { bd = d; hh = col; } }
      v = l < .42 ? darken(hh, .22) : l < .6 ? darken(hh, .06) : hh;
    }
    _b_pm.set(c, v); return v;
  }
  // bcol(col, b) -> colour pushed toward bright toy primaries by b (0 untouched, 1 full)
  K.bcol = (c, b) => !b || b <= 0 ? c : b >= 1 ? _b_prim(c) : mixc(c, _b_prim(c), b);
  K.prim = _b_prim;

  // ---------------------------------------------------------------- time of day
  const _b_TOD = {
    morning: { sky: ['#3385D6', '#87CBF5', '#FFD29A'], sun: [.24, .55], sunR: 1.05, sunC: '#CFB150', glow: '#CFBA7A', light: '#CFB988', la: .2, skew: -.5, night: 0, cloud: '#FFFFFF', cloudSh: '#FFCDB8', out: ['#FFE7C0', .06] },
    afternoon: { sky: ['#216BCC', '#3F95E0', '#79C0F2'], sun: [.76, .2], sunR: 1, sunC: '#CFAE43', glow: '#CFC280', light: '#FFFBEF', la: .17, skew: .28, night: 0, cloud: '#FFFFFF', cloudSh: '#BAD7F5', out: null },
    evening: { sky: ['#4E36A8', '#E66A9C', '#FFA654'], sun: [.68, .74], sunR: 1.45, sunC: '#CF8E4A', glow: '#CF8F45', light: '#CF8744', la: .22, skew: .75, night: .45, cloud: '#FFC4BC', cloudSh: '#D0689C', out: ['#8E3C96', .2] },
    night: { sky: ['#0F1250', '#1C2884', '#3540AE'], moon: [.72, .24], sunR: .9, light: '#6A81CF', la: .06, skew: .3, night: 1, cloud: '#36429E', cloudSh: '#222B7A', out: ['#161E78', .55] },
  };
  // tod(o) -> time-of-day look: { name, sky[3], sun|moon [fx, fy], light, la, skew, night 0..1, ... }
  K.tod = o => { const n = (o && o.time) || 'afternoon'; return Object.assign({ name: n }, _b_TOD[n] || _b_TOD.afternoon); };

  // ctx(cam, t, o, spec) -> render context R shared by all helpers of one set call
  //   o.blockify k, o.blockOrigin [x, y], o.damage, o.damageT0, o.mess, o.seed, o.lamp, o.time
  K.ctx = (cam, t, o = {}, spec = {}) => {
    const tod = K.tod(o), k = clamp(+o.blockify || 0), org = o.blockOrigin || spec.origin || [CX, FLOOR - 230 * U];
    const RB = Math.hypot(W * .62, H * .55);
    const R = { cam, t, o, tod, k, dmg: clamp(+o.damage || 0), mess: clamp(+o.mess || 0), seed: o.seed ?? spec.seed ?? 1, night: tod.night };
    R.lit = o.lamp ?? (tod.night >= .4);
    // bp(x, y, j) -> blockify phase 0..1 of a thing at world (x, y): a wave spreading from blockOrigin
    R.bp = (x, y, j = 0) => {
      if (k <= 0) return 0; if (k >= 1) return 1;
      const d = Math.min(1, Math.hypot(x - org[0], (y - org[1]) * .8) / RB);
      const jj = hash1(j * 7.13 + Math.floor(x / (40 * U)) * .37 + Math.floor(y / (40 * U)) * 1.91) * .18;
      return clamp((k * 1.48 - d - jj) / .3);
    };
    R.skyB = smooth(inv(.3, .8, k));
    // oc(col) -> outdoor colour as seen through a window at this time of day
    R.oc = col => tod.out ? mixc(col, tod.out[0], tod.out[1]) : col;
    return R;
  };

  // view(cam, p, margin) -> visible world rect {x0, x1, y0, y1, z} at depth p
  K.view = (cam, p = 1, m = 0) => {
    const z = 1 + ((cam.z || 1) - 1) * p, r = Math.abs(cam.r || 0) * Math.min(1, p);
    const c = Math.cos(r), s = Math.sin(r), hw = (CX * c + CY * s) / z, hh = (CY * c + CX * s) / z;
    const ty = Math.abs((cam.tilt || 0) * H * .12 * (1 - Math.min(p, 1.4))) / z * 1.3 + Math.abs(cam.tilt || 0) * .06 * hh;
    const sh = (Math.abs(cam.sx || 0) + Math.abs(cam.sy || 0)) / z;
    const cx = CX + ((cam.x ?? CX) - CX) * p, cy = CY + ((cam.y ?? CY) - CY) * p;
    return { x0: cx - hw - m - sh, x1: cx + hw + m + sh, y0: cy - hh - m - sh - ty, y1: cy + hh + m + sh + ty, z };
  };
  // vis(V, x0, x1) -> true if the x span overlaps the view
  K.vis = (V, x0, x1) => x1 >= V.x0 && x0 <= V.x1;
  // at(ctx, cam, p, fn) -> runs fn(ctx) for a depth layer; blurs it via layer() when CAM.blurAt(cam, p) > .7 px
  K.at = (ctx, cam, p, fn) => {
    const bl = CAM.blurAt(cam, p);
    if (bl > .7) layer(ctx, { blur: bl }, lc => fn(lc));
    else { ctx.save(); fn(ctx); ctx.restore(); }
  };
  // zoomAt(cam, p) -> on-screen scale of world units at depth p
  K.zoomAt = (cam, p) => 1 + ((cam.z || 1) - 1) * p;

  // ---------------------------------------------------------------- primitives
  // shadow(ctx, x, y, rx, ry, a) soft contact shadow ellipse
  K.shadow = (ctx, x, y, rx, ry, a = .17) => {
    if (rx <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, Math.max(.02, ry / rx));
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, rgba(INK, a)); g.addColorStop(.55, rgba(INK, a * .75)); g.addColorStop(1, rgba(INK, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill(); ctx.restore();
  };
  // glow(ctx, x, y, r, col, a, comp) radial light glow (screen blend by default)
  K.glow = (ctx, x, y, r, col, a = .5, comp = 'screen') => {
    if (r <= 0 || a <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = comp;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(.3, rgba(col, a * .5)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.restore();
  };
  // sparkle(ctx, x, y, r, col, a) four-point twinkle star
  K.sparkle = (ctx, x, y, r, col = '#FFFFFF', a = 1) => {
    if (a <= 0 || r <= 0) return;
    ctx.save(); ctx.globalAlpha *= clamp(a); ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fillStyle = col; ctx.fill(); ctx.restore();
  };
  // studs(ctx, x, y, w, col, a) a row of toy studs standing on a top edge at y (block look)
  K.studs = (ctx, x, y, w, col, a = 1) => {
    const sp = 40 * U; if (a <= 0 || w < sp * .7) return;
    const n = Math.max(1, Math.round(w / sp)), d = w / n, sw = Math.min(d * .6, 25 * U), sh = 9 * U * clamp(a);
    ctx.beginPath();
    for (let i = 0; i < n; i++) ctx.roundRect(x + d * (i + .5) - sw / 2, y - sh, sw, sh + 3 * U, [sw / 2, sw / 2, 2 * U, 2 * U]);
    ctx.fillStyle = lighten(col, .12); ctx.fill(); ctx.lineWidth = L3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
    if (sh > 5 * U) { ctx.beginPath(); for (let i = 0; i < n; i++) for (const k of [-.2, .2]) { const hx = x + d * (i + .5) + k * sw; ctx.moveTo(hx + 2 * U, y - sh * .45); ctx.arc(hx, y - sh * .45, 2 * U, 0, TAU); } ctx.fillStyle = rgba(darken(col, .5), .7); ctx.fill(); }
  };
  // studsTop(ctx, x0, x1, y, col, a, ry) cylinder studs standing on a top face seen from above
  K.studsTop = (ctx, x0, x1, y, col, a = 1, ry = 5 * U) => {
    const sp = 40 * U; if (a <= 0 || x1 - x0 < sp * .7) return;
    const n = Math.max(1, Math.round((x1 - x0) / sp)), dd = (x1 - x0) / n, rx = Math.min(dd * .3, 12 * U), hh = 7 * U * clamp(a);
    ctx.lineWidth = L3; ctx.strokeStyle = INK;
    for (let i = 0; i < n; i++) {
      const cx = x0 + dd * (i + .5);
      ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI); ctx.lineTo(cx - rx, y - hh); ctx.ellipse(cx, y - hh, rx, ry, 0, Math.PI, TAU); ctx.closePath();
      ctx.fillStyle = darken(col, .08); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, y - hh, rx, ry, 0, 0, TAU); ctx.fillStyle = lighten(col, .14); ctx.fill(); ctx.stroke();
      if (rx > 7 * U) { ctx.beginPath(); for (const k of [-.28, .28]) { ctx.moveTo(cx + k * rx + 1.6 * U, y - hh); ctx.ellipse(cx + k * rx, y - hh, 1.6 * U, 1.1 * U, 0, 0, TAU); } ctx.fillStyle = rgba(darken(col, .5), .7); ctx.fill(); }
    }
  };
  // box(ctx, x, y, w, h, col, o) front-on panel that turns square + studded as o.b -> 1
  //   o: { b, r, lw, gloss, flat, studs (false = none), ink }
  K.box = (ctx, x, y, w, h, col, o = {}) => {
    const b = o.b || 0, c = K.bcol(col, b), r = (o.r ?? Math.min(w, h) * .08) * (1 - b) + b * 3 * U;
    if (b > .5 && o.studs !== false) K.studs(ctx, x, y, w, c, (b - .5) * 2);
    panel(ctx, x, y, w, h, c, { r, lw: o.lw ?? L1, gloss: o.gloss, flat: o.flat, hi: o.hi, lo: o.lo, ink: o.ink });
  };
  // cube(ctx, x, y, w, h, d, col, o) box standing on y: front face x..x+w, top face of depth d seen from
  //   slightly above, side face toward the vanishing point o.vx (default CX). o: { b, r, lw, top, side, studs }
  K.cube = (ctx, x, y, w, h, d, col, o = {}) => {
    const b = o.b || 0, c = K.bcol(col, b), lw = o.lw ?? L1;
    const vx = o.vx ?? CX, dx = clamp((vx - (x + w / 2)) * .045, -d * .8, d * .8);
    const tc = K.bcol(o.top || lighten(col, .16), b), sc = K.bcol(o.side || darken(col, .14), b);
    const yt = y - h;
    ctx.lineJoin = 'round';
    if (Math.abs(dx) > 1) {
      const ex = dx > 0 ? x + w : x;
      pathPts(ctx, [[ex, yt], [ex + dx, yt - d], [ex + dx, y - d], [ex, y]]); fillStroke(ctx, sc, lw);
    }
    if (d > 0) { pathPts(ctx, [[x, yt], [x + w, yt], [x + w + dx, yt - d], [x + dx, yt - d]]); fillStroke(ctx, tc, lw); }
    const r = (o.r ?? 4 * U) * (1 - b);
    panel(ctx, x, yt, w, h, c, { r, lw, gloss: o.gloss, flat: o.flat });
    if (b > .5 && o.studs !== false && d > 6 * U) K.studsTop(ctx, x + dx * .5 + 6 * U, x + w + dx * .5 - 6 * U, yt - d * .5 + 3 * U, tc, (b - .5) * 2, Math.min(5 * U, d * .2));
    return { dx, yt };
  };
  // morph(ctx, ph, ax, ay, fn, size) blockify transition of one prop: squash, pop with jiggle, sparkles.
  //   fn(b) draws the prop with block amount b. (ax, ay) is the squash anchor (usually the floor contact).
  K.morph = (ctx, ph, ax, ay, fn, size = 200 * U) => {
    if (ph <= 0) { fn(0); return; }
    if (ph >= 1) { fn(1); return; }
    const b = smooth(inv(.38, .62, ph));
    let sx, sy;
    if (ph < .5) { const e = Math.sin(inv(0, .5, ph) * Math.PI * .5); sx = 1 + .07 * e; sy = 1 - .13 * e; }
    else { const e = inv(.5, 1, ph), j = Math.exp(-5 * e) * Math.cos(e * 11); sx = 1 + .07 * j; sy = 1 - .13 * j; }
    ctx.save(); ctx.translate(ax, ay); ctx.scale(sx, sy); ctx.translate(-ax, -ay); fn(b); ctx.restore();
    const fl = Math.sin(inv(.3, .95, ph) * Math.PI);
    if (fl > .02) for (let i = 0; i < 3; i++) {
      const hx = hash1(ax * .013 + i * 3.1), hy = hash1(ay * .017 + i * 5.3);
      K.sparkle(ctx, ax + (hx - .5) * size, ay - size * (.15 + .75 * hy), 24 * U * fl * (.6 + .6 * hash1(i + ax * .01)), i === 1 ? '#CFBF58' : '#FFFFFF', fl);
    }
  };
  // tiles(ctx, R, x0, y0, x1, y1, ts, colFn, V, o) blockify overlay: studded plastic tiles pop in over a
  //   surface following R.bp. colFn(cx, cy) -> base colour. V = view rect for culling. o: { studs, lw, seed }
  K.tiles = (ctx, R, x0, y0, x1, y1, ts, colFn, V, o = {}) => {
    if (R.k <= 0) return;
    const i0 = Math.max(0, Math.floor((V.x0 - x0) / ts)), i1 = Math.min(Math.ceil((x1 - x0) / ts), Math.ceil((V.x1 - x0) / ts));
    const j0 = Math.max(0, Math.floor((V.y0 - y0) / ts)), j1 = Math.min(Math.ceil((y1 - y0) / ts), Math.ceil((V.y1 - y0) / ts));
    const full = new Map(), part = [];
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const tx = x0 + i * ts, ty = y0 + j * ts, tw = Math.min(ts, x1 - tx), th = Math.min(ts, y1 - ty);
      if (tw <= 0 || th <= 0) continue;
      const cx = tx + tw / 2, cy = ty + th / 2, ph = R.bp(cx, cy, i * 31 + j * 17 + (o.seed || 0));
      if (ph <= 0) continue;
      let col = colFn(cx, cy); const v = hash1(i * 12.9 + j * 78.2 + (o.seed || 0));
      col = v < .3 ? lighten(col, .05) : v > .75 ? darken(col, .05) : col;
      if (ph >= 1) { if (!full.has(col)) full.set(col, []); full.get(col).push([tx, ty, tw, th]); }
      else part.push([tx, ty, tw, th, col, ph]);
    }
    const lw = o.lw ?? L2, studs = o.studs !== false;
    const drawSet = (list, col) => {
      ctx.beginPath(); for (const [x, y, w, h] of list) ctx.rect(x, y, w, h);
      ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = rgba(INK, .55); ctx.stroke();
      // bevel highlight
      ctx.beginPath(); for (const [x, y, w, h] of list) { ctx.moveTo(x + 4 * U, y + h - 5 * U); ctx.lineTo(x + 4 * U, y + 4 * U); ctx.lineTo(x + w - 5 * U, y + 4 * U); }
      ctx.lineWidth = 3 * U; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke();
      if (studs) {
        ctx.beginPath(); for (const [x, y, w, h] of list) { const r = Math.min(w, h) * .2; ctx.moveTo(x + w / 2 + r, y + h / 2); ctx.arc(x + w / 2, y + h / 2, r, 0, TAU); }
        ctx.fillStyle = lighten(col, .1); ctx.fill(); ctx.lineWidth = L3; ctx.strokeStyle = rgba(darken(col, .45), .6); ctx.stroke();
        ctx.beginPath(); for (const [x, y, w, h] of list) { const r = Math.min(w, h) * .2, hr = Math.max(1.6 * U, r * .14); for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const hx = x + w / 2 + dx * r * .3, hy = y + h / 2 + dy * r * .3; ctx.moveTo(hx + hr, hy); ctx.arc(hx, hy, hr, 0, TAU); } }
        ctx.fillStyle = rgba(darken(col, .5), .65); ctx.fill();
      }
      ctx.beginPath(); for (const [x, y, w, h] of list) if (w > 40 * U && h > 40 * U) ctx.rect(x + 8 * U, y + 8 * U, w - 16 * U, h - 16 * U);
      K.stitch(ctx, 'rgba(255,255,255,.7)', 2 * U, .6);
    };
    for (const [col, list] of full) drawSet(list, col);
    for (const [x, y, w, h, col, ph] of part) {
      const s = backOut(clamp(ph * 1.15), 2.6);
      ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(s, s); ctx.translate(-x - w / 2, -y - h / 2);
      drawSet([[x, y, w, h]], col);
      const fl = 1 - ph; if (fl > 0) { ctx.fillStyle = `rgba(255,255,255,${fl * .75})`; ctx.fillRect(x, y, w, h); }
      ctx.restore();
    }
  };

  // ---------------------------------------------------------------- patchwork kit (our signature craft language)
  // Stitch seams, sewn patches, 4-hole buttons, arches, scallops, quilt / gingham / polka textures, yarn + thread.
  K.THREAD = '#FFFBF2';                         // default thread colour (warm white)
  K.GOLD = '#C69B34';                           // the Patch star gold
  // stitch(ctx, col, lw, dash) strokes the CURRENT path as a sewn seam: short round dashes
  K.stitch = (ctx, col = K.THREAD, lw = 2.6 * U, dash = 1) => {
    ctx.save(); ctx.setLineDash([8 * U * dash, 7 * U * dash]); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.stroke(); ctx.restore();
  };
  // stitchRect(ctx, x, y, w, h, r, col, o) a seam just inside a rounded rect. o: { in (inset, 9 U), lw, dash }
  K.stitchRect = (ctx, x, y, w, h, r = 8 * U, col = K.THREAD, o = {}) => {
    const i = o.in ?? 9 * U; if (w <= 2 * i || h <= 2 * i) return;
    rrect(ctx, x + i, y + i, w - 2 * i, h - 2 * i, Math.max(0, r - i * .6)); K.stitch(ctx, col, o.lw ?? 2.4 * U, o.dash ?? 1);
  };
  // archPath(ctx, x, y, w, h, b) path of an arch-top opening, top-left (x, y); b > .5 -> plain block rect
  K.archPath = (ctx, x, y, w, h, b = 0) => {
    ctx.beginPath();
    if (b > .5) { ctx.rect(x, y, w, h); return; }
    const r = Math.max(1, Math.min(w / 2, h * .5));
    ctx.moveTo(x, y + h); ctx.lineTo(x, y + r); ctx.ellipse(x + w / 2, y + r, Math.max(1, w / 2), r, 0, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.closePath();
  };
  // archPanel(ctx, x, y, w, h, col, o) filled, outlined arch with a soft vertical gradient. o: { b, lw, flat, stitch (thread col) }
  K.archPanel = (ctx, x, y, w, h, col, o = {}) => {
    const b = o.b || 0; K.archPath(ctx, x, y, w, h, b);
    if (o.flat) ctx.fillStyle = col; else { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, lighten(col, .08)); g.addColorStop(1, darken(col, .07)); ctx.fillStyle = g; }
    ctx.fill(); if (o.lw !== 0) { ctx.lineWidth = o.lw ?? L2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(); }
    if (o.stitch) { const i = o.in ?? 10 * U; K.archPath(ctx, x + i, y + i, w - 2 * i, h - 2 * i, b); K.stitch(ctx, o.stitch, 2.4 * U); }
  };
  // starPath(ctx, x, y, r, ri, rot) 5-point star path with soft (rounded) points
  K.starPath = (ctx, x, y, r, ri = .5, rot = 0) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2 + rot, rr = i % 2 ? r * ri : r; i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath();
  };
  // heartPath(ctx, x, y, r) heart path centred on (x, y)
  K.heartPath = (ctx, x, y, r) => {
    ctx.beginPath(); ctx.moveTo(x, y + r * .9);
    ctx.bezierCurveTo(x - r * 1.5, y - r * .1, x - r * .7, y - r * 1.25, x, y - r * .45);
    ctx.bezierCurveTo(x + r * .7, y - r * 1.25, x + r * 1.5, y - r * .1, x, y + r * .9); ctx.closePath();
  };
  // patch(ctx, x, y, r, kind, col, o) a sewn-on patch: 'star' | 'heart' | 'circle' | 'square', with its own stitch ring.
  //   o: { thread, b, rot, lw }
  K.patch = (ctx, x, y, r, kind = 'star', col = '#C84F44', o = {}) => {
    const b = o.b || 0, c = K.bcol(col, b), th = o.thread || K.THREAD, lw = o.lw ?? L3;
    const shape = (s) => {
      if (kind === 'star') K.starPath(ctx, x, y + r * .06, r * s, .52, o.rot || 0);
      else if (kind === 'heart') K.heartPath(ctx, x, y, r * s * .95);
      else if (kind === 'square' || b > .5) rrect(ctx, x - r * s, y - r * s, 2 * r * s, 2 * r * s, r * .25 * s);
      else circle(ctx, x, y, r * s);
    };
    shape(1); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.save(); shape(1); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.28)'; ellipse(ctx, x - r * .25, y - r * .4, r * .45, r * .18, -.4); ctx.fill(); ctx.restore();
    if (r > 9 * U) { shape(kind === 'star' ? .66 : .74); ctx.save(); ctx.setLineDash([Math.max(3 * U, r * .16), Math.max(3 * U, r * .13)]); ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.6 * U, r * .07); ctx.strokeStyle = th; ctx.stroke(); ctx.restore(); }
  };
  // patchStar(ctx, x, y, r, o) THE gold stitched Patch star (once per set). o: { b, rot }
  K.patchStar = (ctx, x, y, r, o = {}) => K.patch(ctx, x, y, r, 'star', K.GOLD, { thread: '#FFF6E0', b: o.b, rot: o.rot, lw: o.lw ?? L2 });
  // button(ctx, x, y, r, col, o) big round 4-hole sewing button seen front-on. o: { b, holes (4|2), thread (cross-stitch col), lw, rim }
  K.button = (ctx, x, y, r, col = '#5390C5', o = {}) => {
    const b = o.b || 0, c = K.bcol(col, b), lw = o.lw ?? (r > 30 * U ? L2 : L3);
    circle(ctx, x, y, r); const g = ctx.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r); g.addColorStop(0, lighten(c, .14)); g.addColorStop(1, darken(c, .06));
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
    if (o.rim !== false) { circle(ctx, x, y, r * .74); ctx.lineWidth = Math.max(1.4 * U, r * .07); ctx.strokeStyle = rgba(darken(c, .35), .45); ctx.stroke(); }
    const n = o.holes || 4, hr = Math.max(1.6 * U, r * .12), hd = r * .3, hp = [];
    for (let i = 0; i < n; i++) { const a = n === 2 ? i * Math.PI : i / 4 * TAU + Math.PI / 4; hp.push([x + Math.cos(a) * hd, y + Math.sin(a) * hd]); }
    if (o.thread) { ctx.beginPath(); if (n === 4) { ctx.moveTo(hp[0][0], hp[0][1]); ctx.lineTo(hp[2][0], hp[2][1]); ctx.moveTo(hp[1][0], hp[1][1]); ctx.lineTo(hp[3][0], hp[3][1]); } else { ctx.moveTo(hp[0][0], hp[0][1]); ctx.lineTo(hp[1][0], hp[1][1]); } ctx.lineWidth = hr * 1.1; ctx.strokeStyle = o.thread; ctx.lineCap = 'round'; ctx.stroke(); }
    ctx.beginPath(); for (const [hx, hy] of hp) { ctx.moveTo(hx + hr, hy); ctx.arc(hx, hy, hr, 0, TAU); } ctx.fillStyle = rgba(darken(c, .5), .8); ctx.fill();
  };
  // buttonTop(ctx, x, y, rx, ry, col, o) a button lying flat (seen from above, ellipse rx x ry) with 4 holes. o: { b, lw, thick }
  K.buttonTop = (ctx, x, y, rx, ry, col, o = {}) => {
    const c = K.bcol(col, o.b || 0), th = o.thick ?? ry * .5, lw = o.lw ?? L3;
    if (th > 0) { ctx.beginPath(); ctx.ellipse(x, y + th, rx, ry, 0, 0, Math.PI); ctx.lineTo(x - rx, y); ctx.ellipse(x, y, rx, ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fillStyle = darken(c, .14); ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); }
    ellipse(ctx, x, y, rx, ry); ctx.fillStyle = lighten(c, .06); ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
    ellipse(ctx, x, y, rx * .74, ry * .74); ctx.lineWidth = Math.max(1.2 * U, rx * .05); ctx.strokeStyle = rgba(darken(c, .35), .4); ctx.stroke();
    ctx.beginPath(); for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const hx = x + dx * rx * .2, hy = y + dy * ry * .2, hr = Math.max(1.4 * U, rx * .07); ctx.moveTo(hx + hr, hy); ctx.ellipse(hx, hy, hr, hr * ry / rx, 0, 0, TAU); }
    ctx.fillStyle = rgba(darken(c, .5), .75); ctx.fill();
  };
  // scallop(ctx, x0, x1, y, r, col, o) a scalloped trim hanging below y (half discs of radius r). o: { b, lw, dots (col), stitch (col),
  //   local (fit whole scallops exactly into x0..x1 instead of the shared world grid) }
  K.scallop = (ctx, x0, x1, y, r, col, o = {}) => {
    const b = o.b || 0, c = K.bcol(col, b);
    let d = 2 * r, ox = CX, i0 = Math.floor((x0 - CX) / d), i1 = Math.ceil((x1 - CX) / d);
    if (o.local) { const n = Math.max(1, Math.round((x1 - x0) / d)); d = (x1 - x0) / n; r = d / 2; ox = x0; i0 = 0; i1 = n; }
    ctx.beginPath(); ctx.moveTo(ox + i0 * d, y);
    for (let i = i0; i < i1; i++) { const cx = ox + i * d + r; if (b > .5) { ctx.lineTo(cx - r, y + r * .8); ctx.lineTo(cx + r, y + r * .8); } else ctx.arc(cx, y, r, Math.PI, 0, true); }
    ctx.lineTo(ox + i1 * d, y); ctx.closePath();
    ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = o.lw ?? L3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
    if (o.stitch && b <= .5) { ctx.beginPath(); for (let i = i0; i < i1; i++) { const cx = ox + i * d + r; ctx.moveTo(cx - r * .62, y); ctx.arc(cx, y, r * .62, Math.PI, 0, true); } K.stitch(ctx, o.stitch, 2 * U, .6); }
    if (o.dots) { ctx.beginPath(); for (let i = i0; i < i1; i++) { const cx = ox + i * d + r; ctx.moveTo(cx + r * .16, y + r * .42); ctx.arc(cx, y + r * .42, r * .16, 0, TAU); } ctx.fillStyle = o.dots; ctx.fill(); }
  };
  // gingham(ctx, x, y, w, h, col, q, a) gingham check overlay in a rect (clip to your shape first)
  K.gingham = (ctx, x, y, w, h, col, q = 26 * U, a = .38) => {
    ctx.fillStyle = rgba(col, a); ctx.beginPath();
    for (let xx = x - ((x % (2 * q)) + 2 * q) % (2 * q); xx < x + w; xx += 2 * q) ctx.rect(xx, y, q, h);
    for (let yy = y - ((y % (2 * q)) + 2 * q) % (2 * q); yy < y + h; yy += 2 * q) ctx.rect(x, yy, w, q);
    ctx.fill();
  };
  // polka(ctx, x, y, w, h, col, q, r) polka dots in a rect (staggered rows); clip first
  K.polka = (ctx, x, y, w, h, col, q = 40 * U, r = 6 * U) => {
    ctx.fillStyle = col; ctx.beginPath();
    for (let j = Math.floor(y / q) - 1, n = 0; j * q < y + h + q && n < 4000; j++) for (let i = Math.floor(x / q) - 1; i * q < x + w + q; i++, n++) { const cx = i * q + (j & 1 ? q / 2 : 0), cy = j * q; ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, TAU); }
    ctx.fill();
  };
  // quilt(ctx, x, y, w, h, q, col, o) quilted diamond stitching over a rect; clip first. o: { lw, dash, tufts (button tuft col) }
  K.quilt = (ctx, x, y, w, h, q = 60 * U, col = K.THREAD, o = {}) => {
    ctx.beginPath();
    const n = Math.ceil((w + h) / q) + 1;
    for (let i = -1; i <= n; i++) { const a = x - h + i * q; ctx.moveTo(a, y + h); ctx.lineTo(a + h, y); ctx.moveTo(a, y); ctx.lineTo(a + h, y + h); }
    K.stitch(ctx, col, o.lw ?? 2.2 * U, o.dash ?? .7);
    if (o.tufts) { ctx.beginPath(); for (let i = -1; i <= n; i++) for (let j = 0; j * q <= h + q; j++) { const cx = x - h + i * q + h / 2 + (j & 1) * q / 2, cy = y + j * q / 2; if (cx < x - 4 * U || cx > x + w + 4 * U || cy > y + h) continue; ctx.moveTo(cx + 3 * U, cy); ctx.arc(cx, cy, 3 * U, 0, TAU); } ctx.fillStyle = o.tufts; ctx.fill(); }
  };
  // yarnBall(ctx, x, y, r, col, o) a ball of yarn with wound strands. o: { b, lit (glows warm), tail [dx, dy] }
  K.yarnBall = (ctx, x, y, r, col = '#C84F44', o = {}) => {
    const b = o.b || 0, c = K.bcol(col, b), lit = !!o.lit;
    if (lit) K.glow(ctx, x, y, r * 4.2, '#CF9F3C', .5);
    if (b > .5) { rrect(ctx, x - r, y - r, 2 * r, 2 * r, 4 * U); } else circle(ctx, x, y, r);
    const g = ctx.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r); g.addColorStop(0, lit ? '#CFC194' : lighten(c, .15)); g.addColorStop(1, lit ? lighten(c, .25) : darken(c, .08));
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = L2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.save(); if (b > .5) { rrect(ctx, x - r, y - r, 2 * r, 2 * r, 4 * U); } else circle(ctx, x, y, r); ctx.clip();
    ctx.beginPath();
    for (let k = -2; k <= 2; k++) { ctx.moveTo(x - r * 1.1, y + k * r * .36 - r * .3); ctx.quadraticCurveTo(x, y + k * r * .36 + r * .35, x + r * 1.1, y + k * r * .36 - r * .3); }
    for (let k = -1; k <= 1; k++) { ctx.moveTo(x + k * r * .45 - r * .2, y - r * 1.1); ctx.quadraticCurveTo(x + k * r * .45 + r * .35, y, x + k * r * .45 - r * .2, y + r * 1.1); }
    ctx.lineWidth = Math.max(1.6 * U, r * .07); ctx.strokeStyle = rgba(darken(c, .35), .55); ctx.lineCap = 'round'; ctx.stroke();
    ctx.restore();
    if (o.tail) { ctx.beginPath(); ctx.moveTo(x + r * .7, y + r * .7); ctx.quadraticCurveTo(x + r * 1.2 + o.tail[0] * .5, y + r + o.tail[1] * .3, x + r + o.tail[0], y + r + o.tail[1]); ctx.lineWidth = Math.max(2 * U, r * .08); ctx.strokeStyle = darken(c, .1); ctx.lineCap = 'round'; ctx.stroke(); }
  };
  // spool(ctx, x, y, w, h, col, thread, o) a wooden thread spool standing on y (centre x): end discs + wound thread.
  //   o: { b, lw } -> top y
  K.spool = (ctx, x, y, w, h, col = '#C18F49', thread = '#C84F44', o = {}) => {
    const b = o.b || 0, wc = K.bcol(col, b), tc = K.bcol(thread, b), lw = o.lw ?? L2, dh = Math.max(10 * U, h * .14), ry = w * .12;
    K.shadow(ctx, x, y, w * .6, ry * 1.2, .16);
    const disc = (yy) => { if (b > .5) { rrect(ctx, x - w / 2, yy - dh, w, dh, 3 * U); fillStroke(ctx, wc, lw); return; } ctx.beginPath(); ctx.ellipse(x, yy, w / 2, ry, 0, 0, Math.PI); ctx.lineTo(x - w / 2, yy - dh); ctx.ellipse(x, yy - dh, w / 2, ry, 0, Math.PI, 0, true); ctx.closePath(); fillStroke(ctx, darken(wc, .08), lw); };
    disc(y);
    const iw = w * .78; panel(ctx, x - iw / 2, y - h + dh, iw, h - 2 * dh, tc, { r: 4 * U * (1 - b), lw });
    ctx.save(); rrect(ctx, x - iw / 2, y - h + dh, iw, h - 2 * dh, 0); ctx.clip(); ctx.beginPath(); for (let yy = y - h + dh + 7 * U; yy < y - dh; yy += 9 * U) { ctx.moveTo(x - iw / 2, yy); ctx.quadraticCurveTo(x, yy + 4 * U, x + iw / 2, yy - 2 * U); } ctx.lineWidth = 1.6 * U; ctx.strokeStyle = rgba(darken(tc, .3), .4); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x - iw * .36, y - h + dh, iw * .12, h - 2 * dh); ctx.restore();
    disc(y - h + dh);
    if (b <= .5) { ellipse(ctx, x, y - h, w / 2, ry); ctx.fillStyle = lighten(wc, .12); ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); ellipse(ctx, x, y - h, w * .1, ry * .3); ctx.fillStyle = rgba(INK, .5); ctx.fill(); }
    return y - h;
  };
  // thread(ctx, x0, y0, x1, y1, sag, col, lw) a sagging thread between two points (current transform)
  K.thread = (ctx, x0, y0, x1, y1, sag, col = INK, lw = 2.5 * U) => {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1); ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.stroke();
  };
  const _b_qpt = (x0, y0, x1, y1, sag, k) => [lerp(x0, x1, k), lerp(y0, y1, k) + sag * 4 * k * (1 - k)];
  // bunting(ctx, x0, y0, x1, y1, sag, o) ribbon bunting: rounded stitched pennants on a thread.
  //   o: { n, cols, b, letters (string), h (pennant height) }
  K.bunting = (ctx, x0, y0, x1, y1, sag, o = {}) => {
    const b = o.b || 0, n = o.n || Math.max(3, Math.round(Math.abs(x1 - x0) / (90 * U))), cols = o.cols || ['#C84F44', '#5390C5', '#C19428', '#7EBB97', '#9267AD'], ph = o.h || 70 * U;
    K.thread(ctx, x0, y0, x1, y1, sag, INK, 2.5 * U);
    for (let i = 0; i < n; i++) {
      const k = (i + .5) / n, [px, py] = _b_qpt(x0, y0, x1, y1, sag, k), pw = Math.abs(x1 - x0) / n * .4, c = K.bcol(cols[i % cols.length], b);
      ctx.beginPath(); ctx.moveTo(px - pw, py); ctx.lineTo(px + pw, py);
      if (b > .5) { ctx.lineTo(px + pw, py + ph * .8); ctx.lineTo(px - pw, py + ph * .8); } else { ctx.lineTo(px + pw * .9, py + ph * .55); ctx.quadraticCurveTo(px, py + ph * 1.25, px - pw * .9, py + ph * .55); }
      ctx.closePath(); fillStroke(ctx, c, L3);
      if (b <= .5) { ctx.beginPath(); ctx.moveTo(px - pw * .7, py + 8 * U); ctx.lineTo(px - pw * .64, py + ph * .52); ctx.quadraticCurveTo(px, py + ph * 1.02, px + pw * .64, py + ph * .52); ctx.lineTo(px + pw * .7, py + 8 * U); K.stitch(ctx, K.THREAD, 2 * U, .6); }
      if (o.letters) { const L = o.letters[i % o.letters.length]; if (L !== ' ') text(ctx, L, px, py + ph * .4, ph * .42, '#FFFFFF', INK, 3.5 * U, TITLE, 400); }
      else if (i % 2 === 0) { circle(ctx, px, py + ph * .4, ph * .1); ctx.fillStyle = K.THREAD; ctx.fill(); }
    }
  };
  // threadLights(ctx, x0, y0, x1, y1, sag, o) string lights on a thread: little stitched star bulbs, glowing when lit.
  //   o: { n, lit, cols, b }
  K.threadLights = (ctx, x0, y0, x1, y1, sag, o = {}) => {
    const n = o.n || Math.max(4, Math.round(Math.abs(x1 - x0) / (70 * U))), cols = o.cols || ['#F0DA6C', '#CA768D', '#59B5EB', '#8ADB58'], lit = !!o.lit, b = o.b || 0;
    K.thread(ctx, x0, y0, x1, y1, sag, INK, 2.5 * U);
    for (let i = 1; i < n; i++) {
      const [px, py] = _b_qpt(x0, y0, x1, y1, sag, i / n), c = cols[i % cols.length];
      if (lit) K.glow(ctx, px, py + 14 * U, 56 * U, c, .65);
      seg(ctx, px, py, px, py + 6 * U, 2 * U, INK);
      if (b > .5) { rrect(ctx, px - 10 * U, py + 5 * U, 20 * U, 20 * U, 3 * U); fillStroke(ctx, K.bcol(c, b), 1.8 * U); }
      else { K.starPath(ctx, px, py + 17 * U, 13 * U, .5, 0); fillStroke(ctx, lit ? lighten(c, .5) : c, 1.8 * U); }
    }
  };
  // patchworkRect(ctx, x, y, w, h, q, cols, seed, o) patchwork squares in a rect with stitched seams. o: { thread, a }
  K.patchworkRect = (ctx, x, y, w, h, q, cols, seed = 1, o = {}) => {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const nx = Math.ceil(w / q), ny = Math.ceil(h / q);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { ctx.fillStyle = cols[Math.floor(hash1(seed * 13.1 + i * 7.3 + j * 3.7) * cols.length)]; ctx.fillRect(x + i * q, y + j * q, q + .5, q + .5); }
    ctx.beginPath(); for (let i = 1; i < nx; i++) { ctx.moveTo(x + i * q, y); ctx.lineTo(x + i * q, y + h); } for (let j = 1; j < ny; j++) { ctx.moveTo(x, y + j * q); ctx.lineTo(x + w, y + j * q); }
    K.stitch(ctx, o.thread || K.THREAD, 2.2 * U, .7);
    ctx.restore();
  };

  // ---------------------------------------------------------------- planes (floors, ground bands)
  // plane(cam, {y0, p0, y1, p1, vx, k0, k1}) -> F(u, v) = [sx, sy, zoom] screen point of a ground plane.
  //   v 0 at the far edge (world y0, depth p0) .. 1 at the near edge (y1, p1), extrapolates beyond.
  //   u is the world x on the near edge; lines of constant u converge toward vx by k0 at the far edge.
  K.plane = (cam, sp) => {
    const { y0, p0, y1, p1 } = sp, vx = sp.vx ?? CX, k0 = sp.k0 ?? 1, k1 = sp.k1 ?? 1, z = cam.z || 1;
    const F = (u, v) => {
      // beyond the near edge depth keeps growing only when zoomed in (zoomed out it would fold back on itself)
      const y = y0 + (y1 - y0) * v, p = p0 + (p1 - p0) * (v <= 1 || z >= 1 ? v : 1), k = k0 + (k1 - k0) * v;
      const s = toScreen(cam, vx + (u - vx) * k, y, p); s.push(1 + (z - 1) * p); return s;
    };
    F.y = v => y0 + (y1 - y0) * v; F.p = v => p0 + (p1 - p0) * (v <= 1 || z >= 1 ? v : 1); F.v = y => (y - y0) / (y1 - y0);
    F.x = (u, v) => vx + (u - vx) * (k0 + (k1 - k0) * v);
    F.u = (x, v) => vx + (x - vx) / (k0 + (k1 - k0) * v);
    F.sp = sp; F.cam = cam;
    // vmax: how far toward the viewer the plane must extend to reach the bottom of the screen
    let vm = 1.2; for (let i = 0; i < 12 && F(vx, vm)[1] < H + 60 * U; i++) vm += .6;
    F.vmax = vm;
    return F;
  };
  // quadF(ctx, F, u0, v0, u1, v1) adds a plane-mapped quad to the current path (screen space)
  K.quadF = (ctx, F, u0, v0, u1, v1) => {
    const a = F(u0, v0), b = F(u1, v0), c = F(u1, v1), d = F(u0, v1);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath();
  };
  // polyF(ctx, F, pts) adds a plane-mapped polygon [[u, v], ...]
  K.polyF = (ctx, F, pts) => { pts.forEach(([u, v], i) => { const s = F(u, v); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); }); ctx.closePath(); };
  // onF(ctx, F, u, v, flat) sets the transform to draw a small object standing (or lying, flat 0..1) at (u, v)
  K.onF = (ctx, F, u, v, flat = 0) => { const s = F(u, v), r = F.cam.r || 0; ctx.setTransform(s[2], 0, 0, s[2], s[0], s[1]); ctx.rotate(r); if (flat) ctx.scale(1, 1 - flat * .55); return s; };
  // uRange(F, x0, x1) -> plank range on screen for culling
  K.uSpan = (F, u) => { const a = F(u, 0)[0], b = F(u, F.vmax)[0]; return [Math.min(a, b), Math.max(a, b)]; };

  // floor(ctx, F, R, o) floor plane in screen space.
  //   o: { kind: 'herringbone' ('wood' is an alias)|'patch'|'tile'|'checker'|'carpet'|'plain', col, col2, cols (patch), size, dv, slope,
  //        thread, seed, line, u0, u1, shine, ao, blockCol }
  K.floor = (ctx, F, R, o = {}) => {
    const cam = F.cam, vm = F.vmax, u0 = o.u0 ?? -1.6 * W, u1 = o.u1 ?? 2.6 * W;
    const col = o.col || '#B77028', kind = o.kind || 'wood';
    SCREEN(ctx); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); K.quadF(ctx, F, u0, 0, u1, vm);
    const a = F(CX, 0), bb = F(CX, vm), g = ctx.createLinearGradient(0, a[1], 0, bb[1]);
    g.addColorStop(0, darken(col, .05)); g.addColorStop(.35, col); g.addColorStop(1, lighten(col, .07));
    ctx.fillStyle = g; ctx.fill();
    const sz = o.size || (kind === 'wood' ? 96 * U : 130 * U);
    const firstU = Math.floor((u0 - CX) / sz) * sz + CX;
    const lw = (o.lw ?? 2.6 * U) * K.zoomAt(cam, 1);
    const lineC = o.line || rgba(darken(col, .45), .32);
    const visU = u => { const [sa, sb] = K.uSpan(F, u); return sb > -300 * U && sa < W + 300 * U; };
    if (kind === 'wood' || kind === 'herringbone') {
      // honey herringbone (chevron columns of short slanted boards; never plank strips)
      const cw = o.size || 110 * U, sl = o.slope ?? .3, dv = o.dv || .15, c2 = o.col2 || darken(col, .1);
      const cols = []; for (let u = firstU, i = Math.round((firstU - CX) / cw); u < u1; u += cw, i++) if (visU(u) || visU(u + cw)) cols.push([u, i]);
      const board = (u, i, v) => { const e = i & 1; return [[u, v + (e ? sl : 0)], [u + cw, v + (e ? 0 : sl)], [u + cw, v + dv + (e ? 0 : sl)], [u, v + dv + (e ? sl : 0)]]; };
      ctx.beginPath();
      for (const [u, i] of cols) for (let v = -sl - dv * ((i & 2) ? .5 : 0), j = 0; v < vm; v += dv, j++) if ((j + (i & 1)) % 2 === 0) K.polyF(ctx, F, board(u, i, v));
      ctx.save(); ctx.clip(); ctx.beginPath(); K.quadF(ctx, F, u0, 0, u1, vm); ctx.fillStyle = c2; ctx.fill(); ctx.restore();
      ctx.beginPath();
      for (const [u, i] of cols) {
        const p0 = F(u, 0), p1 = F(u, vm); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
        for (let v = -sl - dv * ((i & 2) ? .5 : 0); v < vm; v += dv) { const q = board(u, i, v), a0 = F(q[0][0], Math.max(0, q[0][1])), a1 = F(q[1][0], Math.max(0, q[1][1])); if (q[0][1] < 0 && q[1][1] < 0) continue; ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); }
      }
      ctx.lineWidth = lw * .9; ctx.strokeStyle = lineC; ctx.stroke();
    } else if (kind === 'patch') {
      // patchwork squares in a few soft colours, stitched along every seam
      const dv = o.dv || .42, pc = o.cols || [col, o.col2 || darken(col, .06), lighten(col, .05)];
      const buckets = pc.map(() => []);
      for (let u = firstU; u < u1; u += sz) {
        if (!visU(u) && !visU(u + sz)) continue;
        const iu = Math.round((u - CX) / sz);
        for (let v = 0, j = 0; v < vm; v += dv, j++) buckets[Math.floor(hash1(iu * 7.31 + j * 3.17 + (o.seed || 0)) * pc.length)].push([u, v]);
      }
      buckets.forEach((list, k) => { if (!list.length) return; ctx.beginPath(); for (const [u, v] of list) K.quadF(ctx, F, u, v, u + sz, Math.min(vm, v + dv)); ctx.fillStyle = pc[k]; ctx.fill(); });
      ctx.beginPath();
      for (let u = firstU; u < u1; u += sz) { if (!visU(u)) continue; const p0 = F(u, 0), p1 = F(u, vm); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); }
      for (let v = dv; v < vm; v += dv) { const p0 = F(u0, v), p1 = F(u1, v); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); }
      ctx.lineWidth = lw * 1.4; ctx.strokeStyle = rgba(darken(col, .4), .16); ctx.stroke();
      ctx.save(); ctx.setLineDash([9 * U * K.zoomAt(cam, 1), 8 * U * K.zoomAt(cam, 1)]); ctx.lineWidth = lw * .9; ctx.strokeStyle = o.thread || 'rgba(255,255,255,.85)';
      ctx.beginPath();
      const off = .035;
      for (let u = firstU; u < u1; u += sz) { if (!visU(u)) continue; for (const du of [-9 * U, 9 * U]) { const p0 = F(u + du, 0), p1 = F(u + du, vm); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); } }
      for (let v = dv; v < vm; v += dv) for (const dd of [-off, off]) { const p0 = F(u0, v + dd), p1 = F(u1, v + dd); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); }
      ctx.stroke(); ctx.restore();
    } else if (kind === 'tile' || kind === 'checker') {
      const dv = o.dv || .42, c2 = o.col2 || darken(col, .08);
      if (kind === 'checker') {
        ctx.beginPath();
        for (let u = firstU, i = 0; u < u1; u += sz, i++) {
          if (!visU(u) && !visU(u + sz)) continue;
          for (let v = 0, j = 0; v < vm; v += dv, j++) if ((Math.round((u - CX) / sz) + j) % 2 === 0) K.quadF(ctx, F, u, v, u + sz, Math.min(vm, v + dv));
        }
        ctx.fillStyle = c2; ctx.fill();
      }
      ctx.beginPath();
      for (let u = firstU; u < u1; u += sz) { if (!visU(u)) continue; const p0 = F(u, 0), p1 = F(u, vm); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); }
      for (let v = dv; v < vm; v += dv) { const p0 = F(u0, v), p1 = F(u1, v); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); }
      ctx.lineWidth = lw * .8; ctx.strokeStyle = lineC; ctx.stroke();
    } else if (kind === 'carpet') {
      // soft speckle
      ctx.fillStyle = rgba(darken(col, .25), .12);
      const rr = rng(77); ctx.beginPath();
      for (let i = 0; i < 160; i++) { const s = F(lerp(u0 * .3 + CX * .7, u1 * .3 + CX * .7, rr()), rr() * vm); ctx.moveTo(s[0] + 3 * s[2], s[1]); ctx.arc(s[0], s[1], 3 * U * s[2], 0, TAU); }
      ctx.fill();
    }
    // ambient occlusion along the wall
    if (o.ao !== false) {
      ctx.beginPath(); K.quadF(ctx, F, u0, 0, u1, .32);
      const s0 = F(CX, 0), s1 = F(CX, .32), ga = ctx.createLinearGradient(0, s0[1], 0, s1[1]);
      ga.addColorStop(0, rgba(INK, .2)); ga.addColorStop(1, rgba(INK, 0)); ctx.fillStyle = ga; ctx.fill();
    }
    // block tiles on the floor
    if (R.k > 0) K.floorTiles(ctx, F, R, o.blockCol || K.prim(col), o.blockSize || 120 * U, u0, u1);
  };
  // floorTiles(ctx, F, R, col, size, u0, u1) studded plastic floor tiles popping in with the blockify wave
  K.floorTiles = (ctx, F, R, col, sz, u0, u1) => {
    const vm = F.vmax, dv = .5, firstU = Math.floor((u0 - CX) / sz) * sz + CX, zl = K.zoomAt(F.cam, 1);
    const full = [[], []], part = [];
    for (let u = firstU; u < u1; u += sz) {
      const [sa, sb] = K.uSpan(F, u); if (sb < -sz * 2 || sa > W + sz * 2) continue;
      for (let v = 0, j = 0; v < vm; v += dv, j++) {
        const ph = R.bp(F.x(u + sz / 2, v + dv / 2), F.y(v + dv / 2), j * 13 + u * .01);
        if (ph <= 0) continue;
        const ci = (Math.round((u - CX) / sz) + j) & 1;
        if (ph >= 1) full[ci].push([u, v]); else part.push([u, v, ph, ci]);
      }
    }
    const cols = [col, darken(col, .07)];
    const stud = (u, v, c, s = 1) => {
      const m = F(u + sz / 2, v + dv / 2), r = sz * .2 * m[2] * s, ry = r * .55;
      ctx.beginPath(); ctx.ellipse(m[0], m[1], r, ry, 0, 0, Math.PI); ctx.lineTo(m[0] - r, m[1] - r * .45); ctx.ellipse(m[0], m[1] - r * .45, r, ry, 0, Math.PI, TAU); ctx.closePath();
      ctx.fillStyle = darken(c, .1); ctx.fill(); ctx.lineWidth = L3 * m[2]; ctx.strokeStyle = rgba(INK, .5); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(m[0], m[1] - r * .45, r, ry, 0, 0, TAU); ctx.fillStyle = lighten(c, .12); ctx.fill(); ctx.stroke();
      if (r > 6 * U) { ctx.beginPath(); for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const hx = m[0] + dx * r * .26, hy = m[1] - r * .45 + dy * ry * .3; ctx.moveTo(hx + r * .09, hy); ctx.ellipse(hx, hy, r * .09, r * .06, 0, 0, TAU); } ctx.fillStyle = rgba(darken(c, .5), .65); ctx.fill(); }
    };
    for (let ci = 0; ci < 2; ci++) {
      if (!full[ci].length) continue;
      ctx.beginPath(); for (const [u, v] of full[ci]) K.quadF(ctx, F, u, v, u + sz, v + dv);
      ctx.fillStyle = cols[ci]; ctx.fill(); ctx.lineWidth = L2 * zl; ctx.strokeStyle = rgba(INK, .45); ctx.stroke();
      for (const [u, v] of full[ci]) stud(u, v, cols[ci]);
    }
    for (const [u, v, ph, ci] of part) {
      const s = backOut(clamp(ph * 1.1), 2.4), cu = u + sz / 2, cv = v + dv / 2, hu = sz / 2 * s, hv = dv / 2 * s;
      ctx.beginPath(); K.quadF(ctx, F, cu - hu, cv - hv, cu + hu, cv + hv);
      ctx.fillStyle = cols[ci]; ctx.fill(); ctx.lineWidth = L2 * zl; ctx.strokeStyle = rgba(INK, .45); ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${(1 - ph) * .7})`; ctx.fill();
      if (ph > .5) stud(u, v, cols[ci], s);
    }
  };
  // band(ctx, cam, x0, x1, y0, p0, y1, p1, fill) horizontal ground strip between two depths (screen space)
  K.band = (ctx, cam, x0, x1, y0, p0, y1, p1, fill, o = {}) => {
    const F = K.plane(cam, { y0, p0, y1, p1 });
    SCREEN(ctx); ctx.beginPath(); K.quadF(ctx, F, x0, 0, x1, 1);
    if (Array.isArray(fill)) { const a = F(CX, 0), b = F(CX, 1), g = ctx.createLinearGradient(0, a[1], 0, b[1]); fill.forEach((c, i) => g.addColorStop(i / (fill.length - 1), c)); ctx.fillStyle = g; }
    else ctx.fillStyle = fill;
    ctx.fill();
    if (o.edge) { const a = F(x0, 0), b = F(x1, 0); seg(ctx, a[0], a[1], b[0], b[1], (o.lw || L2) * a[2], o.edge); }
    return F;
  };

  // rug(ctx, F, u, v, ru, rv, o) oval / round / rect rug lying on a floor plane
  //   o: { col, col2 (stitch thread), shape: 'scallop'|'oval'|'rect', inner, innerCol, star (sewn star patch: true = gold | col), b }
  K.rug = (ctx, F, u, v, ru, rv, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#C54836', b), c2 = K.bcol(o.col2 || lighten(col, .3), b), zl = F(u, v)[2];
    const shape = b > .5 ? 'rect' : (o.shape || 'scallop');
    const pts = (s, sc = 1) => {
      const out = [];
      if (shape === 'oval' || shape === 'scallop') for (let i = 0; i < 96; i++) { const a = i / 96 * TAU, k = shape === 'scallop' && sc ? 1 - .045 * Math.abs(Math.sin(a * 9)) : 1; out.push([u + Math.cos(a) * ru * s * k, v + Math.sin(a) * rv * s * k]); }
      else for (const [cx, cy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) out.push([u + cx * ru * s, v + cy * rv * s]);
      return out;
    };
    SCREEN(ctx);
    ctx.save(); ctx.beginPath(); K.polyF(ctx, F, pts(1.02)); ctx.translate(0, 6 * U * zl); ctx.fillStyle = rgba(INK, .14); ctx.fill(); ctx.restore();
    ctx.beginPath(); K.polyF(ctx, F, pts(1));
    const a = F(u, v - rv), c = F(u, v + rv), g = ctx.createLinearGradient(0, a[1], 0, c[1]);
    g.addColorStop(0, darken(col, .06)); g.addColorStop(1, lighten(col, .06)); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = L2 * zl; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); K.polyF(ctx, F, pts(.86, 0)); ctx.setLineDash([12 * U * zl, 10 * U * zl]); ctx.lineCap = 'round'; ctx.lineWidth = 3.5 * U * zl; ctx.strokeStyle = c2; ctx.stroke(); ctx.setLineDash([]);
    if (o.inner) { ctx.beginPath(); K.polyF(ctx, F, pts(.55, 0)); ctx.fillStyle = rgba(o.innerCol || lighten(col, .25), o.innerCol ? 1 : .5); ctx.fill(); ctx.lineWidth = L3 * zl; ctx.strokeStyle = rgba(INK, .35); ctx.stroke(); ctx.beginPath(); K.polyF(ctx, F, pts(.47, 0)); ctx.setLineDash([10 * U * zl, 9 * U * zl]); ctx.lineWidth = 3 * U * zl; ctx.strokeStyle = c2; ctx.stroke(); ctx.setLineDash([]); }
    if (o.star && b <= .5) { const s = F(u, v); ctx.save(); ctx.translate(s[0], s[1]); ctx.scale(s[2], s[2] * .42); K.patch(ctx, 0, 0, Math.min(ru * .22, 70 * U), 'star', o.star === true ? K.GOLD : o.star, { thread: '#FFF6E0', lw: L2 }); ctx.restore(); }
    if (b > .5) { // studs on the rug
      for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const s = F(u + i * ru * .35, v + j * rv * .55); ellipse(ctx, s[0], s[1], 10 * U * s[2], 5 * U * s[2]); fillStroke(ctx, lighten(col, .12), L3 * s[2]); }
    }
  };
  // patchF(ctx, F, xa, xb, va, vb, skew, col, a, panes) window light patch on the floor: the window's x span
  //   [xa, xb] at the wall, cast between depths va..vb and skewed sideways by `skew` (world px per unit v)
  K.patchF = (ctx, F, xa, xb, va, vb, skew, col, a, panes = 2) => {
    if (a <= 0) return;
    SCREEN(ctx); ctx.save(); ctx.globalCompositeOperation = 'screen';
    const ua = F.u(xa, 0), ub = F.u(xb, 0), gap = (ub - ua) * .05;
    const s0 = F(ua, va), s1 = F(ua, vb), g = ctx.createLinearGradient(0, s0[1], 0, s1[1]);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, a * .35)); ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < panes; i++) {
      const p0 = lerp(ua, ub, i / panes) + (i ? gap : 0), p1 = lerp(ua, ub, (i + 1) / panes) - (i < panes - 1 ? gap : 0), vm = (va + vb) / 2;
      for (const [q0, q1] of [[va, vm - .03], [vm + .03, vb]]) K.polyF(ctx, F, [[p0 + skew * q0, q0], [p1 + skew * q0, q0], [p1 + skew * q1, q1], [p0 + skew * q1, q1]]);
    }
    ctx.fill(); ctx.restore();
  };
  // beam(ctx, pts, col, a) soft light shaft polygon in screen space (window -> floor)
  K.beam = (ctx, pts, y0, y1, col, a) => {
    if (a <= 0) return;
    SCREEN(ctx); ctx.save(); ctx.globalCompositeOperation = 'screen';
    const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
    pathPts(ctx, pts); ctx.fillStyle = g; ctx.fill(); ctx.restore();
  };

  // ---------------------------------------------------------------- sky
  // blob(ctx, circles, col, lw, ink) union of circles [[x, y, r], ...] with one outer outline (fat stroke, then fill)
  K.blob = (ctx, cs, col, lw = L2, ink = INK) => {
    ctx.beginPath(); for (const [x, y, r] of cs) { ctx.moveTo(x + r, y); ctx.arc(x, y, Math.max(.1, r), 0, TAU); }
    if (lw > 0) { ctx.lineWidth = lw * 2; ctx.strokeStyle = ink; ctx.lineJoin = 'round'; ctx.stroke(); }
    ctx.fillStyle = col; ctx.fill();
  };
  // sun(ctx, x, y, r, td, b, t) sun disc with halo; b -> blocky square sun with square rays
  K.sun = (ctx, x, y, r, td, b = 0, t = 0) => {
    K.glow(ctx, x, y, r * 3.4, td.glow || '#CFBE75', .6, 'source-over');
    if (b < 1) {
      ctx.save(); ctx.globalAlpha *= 1 - b;
      circle(ctx, x, y, r * 1.32); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
      circle(ctx, x, y, r); const g = ctx.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r);
      g.addColorStop(0, lighten(td.sunC || '#CFAE43', .35)); g.addColorStop(1, td.sunC || '#CFAE43'); ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = L3; ctx.strokeStyle = rgba(darken(td.sunC || '#CFAE43', .3), .6); ctx.stroke();
      ctx.restore();
    }
    if (b > 0) {
      ctx.save(); ctx.globalAlpha *= b; ctx.translate(x, y); const s = backOut(b, 2);
      ctx.scale(s, s);
      for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i / 8 * TAU + t * .4); rrect(ctx, r * 1.25, -r * .16, r * .42, r * .32, 3 * U); fillStroke(ctx, '#CFB45A', L3); ctx.restore(); }
      rrect(ctx, -r, -r, 2 * r, 2 * r, 6 * U); fillStroke(ctx, '#F0DA6C', L2);
      rrect(ctx, -r * .78, -r * .78, r * .9, r * .3, 4 * U); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fill();
      ctx.restore();
    }
  };
  // moon(ctx, x, y, r, b) crescent moon with a stitched seam and glow
  K.moon = (ctx, x, y, r, b = 0) => {
    K.glow(ctx, x, y, r * 3.2, '#8093CF', .35, 'source-over');
    ctx.save();
    if (b > .5) { rrect(ctx, x - r, y - r, 2 * r, 2 * r, 5 * U); ctx.fillStyle = '#CFBD7A'; ctx.fill(); ctx.lineWidth = L3; ctx.strokeStyle = rgba('#877338', .5); ctx.stroke(); ctx.restore(); return; }
    // crescent: outer disc minus an offset disc
    const ox = x + r * .45, oy = y - r * .25, orr = r * .86;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.arc(ox, oy, orr, 0, TAU, true);
    const g = ctx.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r); g.addColorStop(0, '#FFFBEA'); g.addColorStop(1, '#C9AF5C');
    ctx.fillStyle = g; ctx.fill('evenodd'); ctx.save(); circle(ctx, x, y, r); ctx.clip(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.moveTo(ox + orr, oy); ctx.arc(ox, oy, orr, 0, TAU); ctx.lineWidth = L3 * 2; ctx.strokeStyle = rgba('#877338', .6); ctx.stroke(); ctx.restore();
    // stitched seam just inside the crescent
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.arc(ox, oy, orr, 0, TAU, true); ctx.clip('evenodd');
    ctx.beginPath(); ctx.arc(x, y, r * .8, 0, TAU); K.stitch(ctx, '#BB9538', Math.max(2 * U, r * .06), .8); ctx.restore();
    ctx.restore();
  };
  // cloud(ctx, x, y, s, col, sh, b) puffy cloud standing on (x, y) bottom-centre, width s; b -> blocky
  K.cloud = (ctx, x, y, s, col = '#FFFFFF', sh = '#D6E7F7', b = 0) => {
    if (b > .5) {
      const q = s * .2; ctx.save(); ctx.lineJoin = 'round';
      const rows = [[-2, 0, 5], [-1, -1, 3], [0, -2, 1]];
      ctx.beginPath(); for (const [ox, oy, n] of rows) ctx.rect(x + ox * q, y + (oy - 1) * q, n * q, q);
      ctx.lineWidth = L2 * 2; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ctx.beginPath(); ctx.rect(x - 2 * q, y - q * .35, 5 * q, q * .35); ctx.fillStyle = '#D4E6F8'; ctx.fill();
      ctx.restore(); return;
    }
    const cs = [[x - s * .3, y - s * .11, s * .16], [x - s * .08, y - s * .2, s * .23], [x + s * .2, y - s * .15, s * .19], [x + s * .38, y - s * .07, s * .11], [x - s * .42, y - s * .05, s * .08]];
    ctx.save();
    ctx.beginPath(); for (const [cx, cy, r] of cs) { ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, TAU); } ctx.rect(x - s * .44, y - s * .1, s * .86, s * .1);
    ctx.lineWidth = L3 * 2; ctx.strokeStyle = rgba(INK, .55); ctx.stroke(); ctx.fillStyle = col; ctx.fill();
    ctx.clip(); ctx.fillStyle = sh; ctx.fillRect(x - s * .6, y - s * .055, s * 1.2, s * .2);
    ctx.beginPath(); ctx.moveTo(x - s * .36, y - s * .08); ctx.lineTo(x + s * .36, y - s * .08); K.stitch(ctx, rgba(darken(sh, .1), .9), Math.max(1.6 * U, s * .012), Math.max(.5, s / (400 * U)));
    ctx.restore();
  };
  // stars(ctx, x0, y0, x1, y1, n, seed, t, a) twinkling stars in a world rect
  K.stars = (ctx, x0, y0, x1, y1, n, seed, t, a = 1) => {
    const r = rng(seed + 11);
    ctx.save();
    for (let i = 0; i < n; i++) {
      const x = lerp(x0, x1, r()), y = lerp(y0, y1, r()), s = r(), tw = .55 + .45 * Math.sin(t * (1.5 + s * 2) + i * 1.7);
      if (s > .82) K.sparkle(ctx, x, y, (9 + 7 * s) * U * (.7 + .3 * tw), '#CFC189', a * tw);
      else { ctx.globalAlpha = a * (.4 + .6 * tw); circle(ctx, x, y, (2 + 2.5 * s) * U); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.globalAlpha = 1; }
    }
    ctx.restore();
  };
  // constellations(ctx, x, y, w, h, seed, t) two little stitched-star constellations (dashed thread between soft stars)
  K.constellations = (ctx, x, y, w, h, seed = 1, t = 0) => {
    const r = rng(seed * 3 + 41), sz = Math.min(w, h);
    for (let k = 0; k < 2; k++) {
      const cx = x + w * (k ? .22 + r() * .15 : .55 + r() * .15), cy = y + h * (.2 + r() * .35), pts = [];
      for (let i = 0; i < 5; i++) pts.push([cx + (i - 2) * sz * .09 + (r() - .5) * sz * .05, cy + (r() - .5) * sz * .16]);
      ctx.beginPath(); pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); K.stitch(ctx, 'rgba(255,246,208,.55)', Math.max(1.4 * U, sz * .004), Math.max(.4, sz / (900 * U)));
      pts.forEach(([px, py], i) => { const tw = .75 + .25 * Math.sin(t * 2 + i * 1.3 + k); K.starPath(ctx, px, py, Math.max(4 * U, sz * .016) * (i % 2 ? .8 : 1.1) * tw, .5, 0); ctx.fillStyle = '#CFBE75'; ctx.fill(); });
    }
  };
  // hills(ctx, x0, x1, y, h, col, seed, o) rolling silhouette (far layer); o: { lw, trees: n, treeCol, b }
  K.hills = (ctx, x0, x1, y, h, col, seed = 1, o = {}) => {
    const b = o.b || 0; ctx.beginPath(); ctx.moveTo(x0, y + h * 4);
    const st = 30 * U;
    for (let x = x0; x <= x1 + st; x += st) {
      let yy = y - h * (.55 + .45 * noise1(x / (420 * U), seed)) - h * .25 * noise1(x / (130 * U), seed + 4);
      if (b > .5) yy = Math.round(yy / (40 * U)) * 40 * U;
      ctx.lineTo(x, yy);
    }
    ctx.lineTo(x1 + st, y + h * 4); ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); if (o.lw !== 0) { ctx.lineWidth = o.lw || L3; ctx.strokeStyle = rgba(INK, .35); ctx.stroke(); }
  };
  // treeLine(ctx, x0, x1, y, s, col, seed, b) row of round far trees standing on y
  K.treeLine = (ctx, x0, x1, y, s, col, seed = 1, b = 0) => {
    const r = rng(seed + 5), cs = [];
    for (let x = x0; x < x1; x += s * (.55 + r() * .35)) cs.push([x, y - s * (.45 + r() * .35), s * (.38 + r() * .2)]);
    if (b > .5) { ctx.beginPath(); for (const [x, yy, rr2] of cs) ctx.rect(x - rr2, yy - rr2, rr2 * 2, rr2 * 2 + (y - yy)); ctx.lineWidth = L3 * 2; ctx.strokeStyle = rgba(INK, .4); ctx.stroke(); ctx.fillStyle = col; ctx.fill(); return; }
    cs.push([x0 - s, y, s * .2]);
    ctx.beginPath(); for (const [x, yy, rr2] of cs) { ctx.moveTo(x + rr2, yy); ctx.arc(x, yy, rr2, 0, TAU); } ctx.rect(x0 - s, y - s * .5, x1 - x0 + 2 * s, s * .6);
    ctx.lineWidth = L3 * 2; ctx.strokeStyle = rgba(INK, .4); ctx.stroke(); ctx.fillStyle = col; ctx.fill();
  };
  // skyFill(ctx, cam, R, yTop, yBot, p) full-frame sky gradient (screen space; clip first for windows)
  K.skyFill = (ctx, cam, R, yTop, yBot, p = .1) => {
    const a = toScreen(cam, CX, yTop, p), b2 = toScreen(cam, CX, yBot, p), td = R.tod, kb = R.skyB;
    const bc = ['#4FB0FF', '#8FD4FF', '#FFC8E0'];
    const cs = td.sky.map((c, i) => kb > 0 ? mixc(c, bc[i], kb * (1 - td.night * .7)) : c);
    SCREEN(ctx); const g = ctx.createLinearGradient(0, a[1], 0, b2[1]);
    g.addColorStop(0, cs[0]); g.addColorStop(.55, cs[1]); g.addColorStop(1, cs[2]);
    ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, H + 20);
  };
  // skyBodies(ctx, cam, t, R, box, o) sun or moon, stars, drifting clouds placed inside world box {x, y, w, h}
  //   (drawn at depth o.p, default .12). o: { clouds: n, sunScale, seed, noSun }
  K.skyBodies = (ctx, cam, t, R, box, o = {}) => {
    const td = R.tod, p = o.p ?? .12, kb = R.skyB, seed = o.seed ?? R.seed;
    applyCam(ctx, cam, p);
    const sr = (o.sunR ?? Math.min(box.w, box.h) * .085) * (td.sunR || 1);
    if (td.night >= 1) {
      K.stars(ctx, box.x - box.w * .3, box.y - box.h * .2, box.x + box.w * 1.3, box.y + box.h * .75, o.stars ?? Math.round(40 * box.w * box.h / (1000 * 700 * U * U)) + 6, seed, t, 1);
      if (o.constellations !== false) K.constellations(ctx, box.x - box.w * .1, box.y, box.w * 1.2, box.h * .7, seed, t);
      if (!o.noSun) K.moon(ctx, box.x + box.w * td.moon[0], box.y + box.h * td.moon[1], sr * .95, kb);
    } else if (!o.noSun) K.sun(ctx, box.x + box.w * td.sun[0], box.y + box.h * td.sun[1], sr, td, kb, t);
    applyCam(ctx, cam, p + .06);
    const n = o.clouds ?? 3, r = rng(seed + 3), span = box.w * 1.8;
    for (let i = 0; i < n; i++) {
      const s = box.w * (.16 + r() * .12) * (o.cloudScale || 1), sp = (6 + r() * 8) * U;
      const x = box.x - box.w * .4 + (((r() * span + t * sp) % span) + span) % span, y = box.y + box.h * (.14 + r() * .32);
      K.cloud(ctx, x, y, s, td.cloud, td.cloudSh, kb);
    }
  };

  // ---------------------------------------------------------------- walls
  // wall(ctx, R, V, o) back wall in the current transform.
  //   o: { x0, x1, top, base, col, pattern: 'dots'|'stripes'|'stars'|'starprint'|'hearts'|'diamond'|'quilt'|'gingham'|'plain', pcol, psize,
  //        wain: { h, col, panels, rail, stitch } | false, skirt: { h, col }, crown: { col, h } | false, sheen, blockCol, blockCol2,
  //        seams (stitched wall-panel seams, default every 520 U; false = none), thread, scallop (trim col under the crown; false = none) }
  K.wall = (ctx, R, V, o) => {
    const x0 = Math.max(o.x0 ?? -2 * W, V.x0 - 50 * U), x1 = Math.min(o.x1 ?? 3 * W, V.x1 + 50 * U), top = o.top, base = o.base;
    const col = o.col || '#CCB287';
    const g = ctx.createLinearGradient(0, top, 0, base); g.addColorStop(0, darken(col, .04)); g.addColorStop(.5, col); g.addColorStop(1, lighten(col, .03));
    ctx.fillStyle = g; ctx.fillRect(x0, top - 2000 * U, x1 - x0, base - top + 2000 * U + 2);
    const wain = o.wain, wt = wain ? base - wain.h : base;
    // wallpaper pattern (culled)
    const pc = o.pcol || darken(col, .07), ps = o.psize || 70 * U, pat = o.pattern || 'plain';
    if (pat !== 'plain') {
      const ya = Math.max(top, V.y0 - ps), yb = Math.min(wt, V.y1 + ps);
      const ia = Math.floor((x0 - CX) / ps), ib = Math.ceil((x1 - CX) / ps), ja = Math.floor((ya - top) / ps), jb = Math.ceil((yb - top) / ps);
      ctx.save(); ctx.beginPath(); ctx.rect(x0, top, x1 - x0, wt - top); ctx.clip();
      ctx.beginPath(); ctx.fillStyle = pc; ctx.strokeStyle = pc;
      if (pat === 'stripes') {
        for (let i = ia; i <= ib; i++) if (i % 2 === 0) ctx.rect(CX + i * ps, top, ps * .5, wt - top);
        ctx.fill();
      } else if (pat === 'quilt') {
        K.quilt(ctx, x0, ya, x1 - x0, yb - ya, ps, pc, { tufts: pc });
      } else if (pat === 'gingham') {
        K.gingham(ctx, x0, ya, x1 - x0, yb - ya, pc, ps * .5, .3);
      } else if (pat === 'starprint') {
        for (let j = ja; j <= jb; j++) for (let i = ia; i <= ib; i++) {
          const x = CX + i * ps + (j % 2 ? ps / 2 : 0), y = top + j * ps, big = hash1(i * 3.1 + j * 7.7) > .6, d = (big ? 12 : 7) * U;
          if (big) { K.starPath(ctx, x, y, d, .48, hash1(i + j * 5) * .6); ctx.fill(); ctx.beginPath(); }
          else { ctx.moveTo(x + 4 * U, y); ctx.arc(x, y, 4 * U, 0, TAU); }
        }
        ctx.fill();
      } else {
        for (let j = ja; j <= jb; j++) for (let i = ia; i <= ib; i++) {
          const x = CX + i * ps + (j % 2 ? ps / 2 : 0), y = top + j * ps;
          if (pat === 'dots') { ctx.moveTo(x + 5 * U, y); ctx.arc(x, y, 5 * U, 0, TAU); }
          else if (pat === 'diamond') { const d = 9 * U; ctx.moveTo(x, y - d); ctx.lineTo(x + d * .7, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d * .7, y); ctx.closePath(); }
          else if (pat === 'stars') { const d = (hash1(i * 3.1 + j * 7.7) > .5 ? 11 : 7) * U; ctx.moveTo(x, y - d); ctx.quadraticCurveTo(x, y, x + d, y); ctx.quadraticCurveTo(x, y, x, y + d); ctx.quadraticCurveTo(x, y, x - d, y); ctx.quadraticCurveTo(x, y, x, y - d); }
          else if (pat === 'hearts') { const d = 8 * U; ctx.moveTo(x, y + d); ctx.bezierCurveTo(x - d * 1.6, y - d * .2, x - d * .5, y - d * 1.4, x, y - d * .4); ctx.bezierCurveTo(x + d * .5, y - d * 1.4, x + d * 1.6, y - d * .2, x, y + d); }
        }
        ctx.fill();
      }
      ctx.restore();
    }
    // glossy diagonal sheen
    if (o.sheen !== false) {
      ctx.save(); ctx.beginPath(); ctx.rect(x0, top, x1 - x0, wt - top); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.13)';
      const sw = 900 * U, hh = wt - top;
      for (let x = Math.floor((x0 - CX) / sw) * sw + CX; x < x1 + hh; x += sw) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + 190 * U, top); ctx.lineTo(x + 190 * U - hh * .55, wt); ctx.lineTo(x - hh * .55, wt); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 240 * U, top); ctx.lineTo(x + 290 * U, top); ctx.lineTo(x + 290 * U - hh * .55, wt); ctx.lineTo(x + 240 * U - hh * .55, wt); ctx.fill(); }
      ctx.restore();
    }
    // wainscot
    if (wain) {
      const wc = wain.col || '#FFF8EC';
      const g2 = ctx.createLinearGradient(0, wt, 0, base); g2.addColorStop(0, wc); g2.addColorStop(1, darken(wc, .05));
      ctx.fillStyle = g2; ctx.fillRect(x0, wt, x1 - x0, base - wt);
      if (wain.panels !== false) {
        const pw = wain.pw || 150 * U, gap = 26 * U, ph = base - wt - 34 * U - (o.skirt ? o.skirt.h : 30 * U) - 20 * U;
        const xs = []; for (let x = Math.floor((x0 - CX) / pw) * pw + CX; x < x1; x += pw) xs.push(x);
        ctx.beginPath();
        for (const x of xs) { const ax = x + gap / 2, aw = pw - gap, ar = Math.min(aw / 2, ph * .45); ctx.moveTo(ax, wt + 34 * U + ph); ctx.lineTo(ax, wt + 34 * U + ar); ctx.ellipse(ax + aw / 2, wt + 34 * U + ar, aw / 2, ar, 0, Math.PI, 0); ctx.lineTo(ax + aw, wt + 34 * U + ph); ctx.closePath(); }
        ctx.fillStyle = rgba('#FFFFFF', .22); ctx.fill(); ctx.lineWidth = L3; ctx.strokeStyle = rgba(darken(wc, .5), .35); ctx.stroke();
        if (wain.stitch !== false) { ctx.beginPath(); for (const x of xs) { const i = 9 * U, ax = x + gap / 2 + i, aw = pw - gap - 2 * i, ar = Math.min(aw / 2, ph * .45); ctx.moveTo(ax, wt + 34 * U + ph - i); ctx.lineTo(ax, wt + 34 * U + i + ar); ctx.ellipse(ax + aw / 2, wt + 34 * U + i + ar, aw / 2, ar, 0, Math.PI, 0); ctx.lineTo(ax + aw, wt + 34 * U + ph - i); } K.stitch(ctx, wain.stitch || o.thread || K.THREAD, 2.2 * U, .7); }
      }
      // chair rail
      ctx.fillStyle = wain.rail || darken(wc, .04); ctx.fillRect(x0, wt - 8 * U, x1 - x0, 22 * U);
      seg(ctx, x0, wt - 8 * U, x1, wt - 8 * U, L2, INK); seg(ctx, x0, wt + 14 * U, x1, wt + 14 * U, L3, rgba(INK, .6));
    }
    // stitched wall-panel seams (the wall is sewn from big fabric panels)
    if (o.seams !== false) {
      const sp = o.seams || 520 * U, th = o.thread || rgba(K.THREAD, .9);
      ctx.beginPath(); for (let x = Math.floor((x0 - CX) / sp) * sp + CX + sp / 2; x < x1; x += sp) { ctx.moveTo(x, Math.max(top, V.y0 - 20 * U)); ctx.lineTo(x, wt - (wain ? 10 * U : 0)); }
      ctx.lineWidth = 3 * U; ctx.strokeStyle = rgba(darken(col, .3), .16); ctx.stroke();
      ctx.beginPath(); for (let x = Math.floor((x0 - CX) / sp) * sp + CX + sp / 2; x < x1; x += sp) for (const dx of [-8 * U, 8 * U]) { ctx.moveTo(x + dx, Math.max(top, V.y0 - 20 * U)); ctx.lineTo(x + dx, wt - (wain ? 10 * U : 0)); }
      K.stitch(ctx, th, 2.4 * U, .8);
    }
    // skirting
    const sk = o.skirt || { h: 30 * U, col: '#F4EBDD' };
    ctx.fillStyle = sk.col; ctx.fillRect(x0, base - sk.h, x1 - x0, sk.h);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x0, base - sk.h + 3 * U, x1 - x0, 4 * U);
    seg(ctx, x0, base - sk.h, x1, base - sk.h, L2, INK); seg(ctx, x0, base, x1, base, L2, INK);
    if (sk.h > 18 * U) { ctx.beginPath(); ctx.moveTo(x0, base - sk.h * .45); ctx.lineTo(x1, base - sk.h * .45); K.stitch(ctx, o.thread || K.THREAD, 2.2 * U, .8); }
    // crown moulding + ceiling
    if (o.crown !== false) {
      const cr = o.crown || {}, cc = cr.col || '#FFF8EC', ch = cr.h || 34 * U;
      ctx.fillStyle = o.ceil || darken(col, .1); ctx.fillRect(x0, top - 2000 * U, x1 - x0, 2000 * U);
      ctx.fillStyle = cc; ctx.fillRect(x0, top, x1 - x0, ch);
      ctx.fillStyle = rgba(INK, .08); ctx.fillRect(x0, top + ch * .55, x1 - x0, ch * .45);
      seg(ctx, x0, top, x1, top, L2, INK); seg(ctx, x0, top + ch, x1, top + ch, L2, INK);
      if (o.scallop !== false) K.scallop(ctx, x0, x1, top + ch, 22 * U, o.scallop || cc, { stitch: o.thread || darken(cc, .2), dots: o.scallopDots });
    }
    // block tiles
    if (R.k > 0) {
      const ca = o.blockCol || K.prim(col), cb = o.blockCol2 || (wain ? K.prim(wain.col || '#FFF8EC') : darken(ca, .1));
      K.tiles(ctx, R, x0 - ((x0 - CX) % (110 * U) + 110 * U) % (110 * U), top, x1, base, 110 * U, (cx, cy) => cy > wt ? cb : ca, V);
    }
  };

  // frame(ctx, x, y, w, h, o) hanging picture, (x, y) = top-centre nail. o: { col, mat, kind, seed, tilt, b, t }
  //   kind: 'family' | 'land' | 'pet' | 'abstract' | 'sun' | fn(ctx, x, y, w, h)
  K.frame = (ctx, x, y, w, h, o = {}) => {
    const b = o.b || 0, fc = K.bcol(o.col || '#AD621D', b), kind = o.kind || 'land', seed = o.seed || 1;
    ctx.save(); ctx.translate(x, y); ctx.rotate(o.tilt || 0);
    K.shadow(ctx, 6 * U, h + 8 * U, w * .45, 10 * U, .06);
    ctx.fillStyle = rgba(INK, .1); rrect(ctx, -w / 2 + 6 * U, 8 * U, w, h, 6 * U); ctx.fill();
    panel(ctx, -w / 2, 0, w, h, fc, { r: 12 * U * (1 - b), lw: L2 });
    const m = Math.min(w, h) * .1, iw = w - 2 * m, ih = h - 2 * m;
    ctx.save(); rrect(ctx, -w / 2 + m, m, iw, ih, 3 * U); ctx.clip();
    const ix = -w / 2 + m, iy = m;
    if (typeof kind === 'function') kind(ctx, ix, iy, iw, ih);
    else _b_pic(ctx, kind, ix, iy, iw, ih, seed, b);
    ctx.restore();
    rrect(ctx, -w / 2 + m, m, iw, ih, 3 * U); ctx.lineWidth = L3; ctx.strokeStyle = INK; ctx.stroke();
    if (b <= .5) K.stitchRect(ctx, -w / 2, 0, w, h, 6 * U, K.THREAD, { in: m * .5, lw: 2 * U, dash: .6 });
    // glass glint
    ctx.save(); rrect(ctx, -w / 2 + m, m, iw, ih, 3 * U); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath(); ctx.moveTo(ix + iw * .55, iy); ctx.lineTo(ix + iw * .75, iy); ctx.lineTo(ix + iw * .35, iy + ih); ctx.lineTo(ix + iw * .15, iy + ih); ctx.fill(); ctx.restore();
    ctx.restore();
  };
  function _b_pic(ctx, kind, x, y, w, h, seed, b) {
    const r = rng(seed * 7 + 3);
    if (kind === 'family' || kind === 'pet') {
      ctx.fillStyle = ['#79ADCA', '#CDA977', '#A2C58B', '#F6D2DE'][Math.floor(r() * 4)]; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#70B74E'; ctx.fillRect(x, y + h * .72, w, h * .28);
      const n = kind === 'pet' ? 1 : 2 + Math.floor(r() * 3), cols = ['#C02916', '#165DC0', '#C69633', '#29A43A', '#8438BB', '#C5376B'];
      for (let i = 0; i < n; i++) {
        const cx = x + w * (i + .5) / n, s = Math.min(w / n * .55, h * .3) * (.8 + r() * .35), base = y + h * .95;
        if (kind === 'pet') { K.blob(ctx, [[cx, base - s * .5, s * .55], [cx - s * .5, base - s * 1.1, s * .3], [cx + s * .5, base - s * 1.1, s * .3]], '#B77723', 1.6 * U); continue; }
        const c = cols[Math.floor(r() * cols.length)];
        rrect(ctx, cx - s * .45, base - s * 1.05, s * .9, s * 1.05, 3 * U); fillStroke(ctx, c, 1.8 * U);
        rrect(ctx, cx - s * .38, base - s * 1.85, s * .76, s * .74, s * .2); fillStroke(ctx, ['#EFC6A7', '#DDA880', '#A66C49', '#F8DEC8'][Math.floor(r() * 4)], 1.8 * U);
        ctx.fillStyle = INK; circle(ctx, cx - s * .14, base - s * 1.5, s * .05); ctx.fill(); circle(ctx, cx + s * .14, base - s * 1.5, s * .05); ctx.fill();
        ctx.beginPath(); ctx.arc(cx, base - s * 1.4, s * .14, .2, Math.PI - .2); ctx.lineWidth = 1.6 * U; ctx.strokeStyle = INK; ctx.stroke();
        rrect(ctx, cx - s * .42, base - s * 1.95, s * .84, s * .26, s * .1); fillStroke(ctx, ['#6B3516', '#2E2230', '#AC560F', '#864319'][Math.floor(r() * 4)], 1.6 * U);
      }
    } else if (kind === 'land' || kind === 'sun') {
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#549FC8'); g.addColorStop(1, '#E3F4FB'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      circle(ctx, x + w * .72, y + h * .3, Math.min(w, h) * .13); ctx.fillStyle = '#CFAF4F'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * .7); ctx.quadraticCurveTo(x + w * .3, y + h * .38, x + w * .6, y + h * .68); ctx.quadraticCurveTo(x + w * .8, y + h * .5, x + w, y + h * .62); ctx.lineTo(x + w, y + h); ctx.closePath(); fillStroke(ctx, '#46AB3B', 1.8 * U);
      ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * .85); ctx.quadraticCurveTo(x + w * .5, y + h * .7, x + w, y + h * .86); ctx.lineTo(x + w, y + h); ctx.closePath(); fillStroke(ctx, '#2D9C2E', 1.8 * U);
    } else {
      ctx.fillStyle = ['#CDB38E', '#E8F0FA', '#F9E1E8'][Math.floor(r() * 3)]; ctx.fillRect(x, y, w, h);
      for (let i = 0; i < 3; i++) { const c = ['#C64937', '#3F81C6', '#C89E34', '#5FB178'][Math.floor(r() * 4)]; if (r() > .5) { circle(ctx, x + w * r(), y + h * r(), Math.min(w, h) * (.15 + r() * .15)); } else { ctx.beginPath(); ctx.rect(x + w * r() * .7, y + h * r() * .7, w * .3, h * .3); } fillStroke(ctx, c, 1.6 * U); }
    }
    if (b > .5) { ctx.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 4; i++) ctx.fillRect(x + i * w / 4, y, 2 * U, h); }
  }

  // poster(ctx, x, y, w, h, o) taped poster, (x, y) top-left. o: { kind: 'rocket'|'game'|'star'|'read'|'kind'|'abc'|'science'|'heart', title, col, b, tilt }
  K.poster = (ctx, x, y, w, h, o = {}) => {
    const b = o.b || 0, kind = o.kind || 'star', col = K.bcol(o.col || { rocket: '#192F84', game: '#4C33AA', star: '#5390C5', read: '#4EA29A', kind: '#C84F44', abc: '#FFF4DC', science: '#3082B6', heart: '#CA768D' }[kind] || '#4980C0', b);
    ctx.save(); ctx.translate(x + w / 2, y); ctx.rotate(o.tilt || 0); ctx.translate(-w / 2, 0);
    ctx.fillStyle = rgba(INK, .1); ctx.fillRect(6 * U, 8 * U, w, h);
    panel(ctx, 0, 0, w, h, col, { r: 4 * U * (1 - b), lw: L2 });
    const tt = o.title, fs = Math.min(w * .17, 46 * U);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    if (kind === 'rocket') {
      K.stars(ctx, 0, 0, w, h * .8, 10, 4, 0, .9);
      ctx.save(); ctx.translate(w * .5, h * .48); ctx.rotate(.5);
      ctx.beginPath(); ctx.moveTo(0, -h * .28); ctx.quadraticCurveTo(w * .17, -h * .1, w * .11, h * .14); ctx.lineTo(-w * .11, h * .14); ctx.quadraticCurveTo(-w * .17, -h * .1, 0, -h * .28); fillStroke(ctx, '#F4F1EA', L3);
      circle(ctx, 0, -h * .07, w * .05); fillStroke(ctx, '#2993C5', L3);
      ctx.beginPath(); ctx.moveTo(-w * .11, h * .06); ctx.lineTo(-w * .2, h * .18); ctx.lineTo(-w * .1, h * .14); fillStroke(ctx, '#C02916', L3);
      ctx.beginPath(); ctx.moveTo(w * .11, h * .06); ctx.lineTo(w * .2, h * .18); ctx.lineTo(w * .1, h * .14); fillStroke(ctx, '#C02916', L3);
      ctx.beginPath(); ctx.moveTo(-w * .07, h * .15); ctx.quadraticCurveTo(0, h * .34, w * .07, h * .15); fillStroke(ctx, '#CF9136', L3);
      ctx.restore();
      text(ctx, tt || 'BLAST OFF', w / 2, h * .88, fs * .8, '#CFAE43', INK, 0, TITLE, 400);
    } else if (kind === 'game') {
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3B8FCF'); g.addColorStop(1, '#7EAFCF'); ctx.fillStyle = g; ctx.fillRect(w * .06, h * .2, w * .88, h * .62);
      ctx.fillStyle = '#25AA37'; ctx.fillRect(w * .06, h * .7, w * .88, h * .12);
      for (const [px, py, c] of [[.2, .55, '#C69633'], [.62, .45, '#C02916'], [.75, .62, '#165DC0']]) { rrect(ctx, w * px, h * py, w * .16, h * .06, 2 * U); fillStroke(ctx, c, L3); }
      rrect(ctx, w * .42, h * .36, w * .14, h * .14, 3 * U); fillStroke(ctx, '#F8DEC8', L3);
      rrect(ctx, w * .42, h * .5, w * .14, h * .12, 2 * U); fillStroke(ctx, '#C02916', L3);
      text(ctx, tt || 'OBBY RUSH', w / 2, h * .11, fs * .85, '#CFAF13', INK, 5 * U, TITLE, 400);
    } else if (kind === 'star') {
      K.patchStar(ctx, w / 2, h * .45, .36 * Math.min(w, h), { b });
      text(ctx, tt || 'YOU CAN DO IT!', w / 2, h * .86, fs * .6, INK, INK, 0, UIF, 700);
    } else if (kind === 'abc' || kind === 'read' || kind === 'kind' || kind === 'science' || kind === 'heart') {
      const label = tt || { abc: 'ABC', read: 'READ!', kind: 'BE KIND', science: 'SCIENCE', heart: 'LOVE' }[kind];
      if (kind === 'science') { circle(ctx, w / 2, h * .42, w * .14); fillStroke(ctx, '#CFB150', L3); for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(w / 2, h * .42); ctx.rotate(i * Math.PI / 3); ellipse(ctx, 0, 0, w * .34, w * .11); ctx.lineWidth = L3; ctx.strokeStyle = '#FFFFFF'; ctx.stroke(); ctx.restore(); } }
      else if (kind === 'read') { rrect(ctx, w * .2, h * .25, w * .6, h * .34, 4 * U); fillStroke(ctx, '#FFFFFF', L3); seg(ctx, w * .5, h * .25, w * .5, h * .59, L3); }
      else if (kind === 'kind' || kind === 'heart') { const s = w * .22, cx = w / 2, cy = h * .45; ctx.beginPath(); ctx.moveTo(cx, cy + s); ctx.bezierCurveTo(cx - s * 1.8, cy - s * .1, cx - s * .6, cy - s * 1.4, cx, cy - s * .4); ctx.bezierCurveTo(cx + s * .6, cy - s * 1.4, cx + s * 1.8, cy - s * .1, cx, cy + s); fillStroke(ctx, '#CF274B', L3); }
      else { text(ctx, 'A', w * .28, h * .42, w * .3, '#C02916', INK, 4 * U, TITLE, 400); text(ctx, 'B', w * .5, h * .42, w * .3, '#165DC0', INK, 4 * U, TITLE, 400); text(ctx, 'C', w * .72, h * .42, w * .3, '#29A43A', INK, 4 * U, TITLE, 400); }
      text(ctx, label, w / 2, h * .82, fs * .75, '#FFFFFF', INK, 5 * U, TITLE, 400);
    }
    ctx.restore();
    if (b <= .5) K.stitchRect(ctx, 0, 0, w, h, 4 * U, K.THREAD, { in: 8 * U, lw: 2 * U, dash: .6 });
    // sewn on with two buttons
    for (const tx of [w * .12, w * .88]) K.button(ctx, tx, 10 * U, 11 * U, ['#C84F44', '#5390C5'][tx > w / 2 ? 1 : 0], { b, lw: 1.8 * U });
    ctx.restore();
  };

  // ---------------------------------------------------------------- outdoor props (also used by exteriors)
  // tree(ctx, x, y, s, seed, o) round cartoon tree standing on (x, y); s = canopy width.
  //   o: { col, trunk, b, t (sway), kind: 'round'|'tall'|'pine'|'topiary' (stitched ball topiary in a pot), pot, lw, apples }
  K.tree = (ctx, x, y, s, seed = 1, o = {}) => {
    const b = o.b || 0, r = rng(seed * 13 + 1), kind = o.kind || 'round', lw = o.lw ?? L2;
    const col = K.bcol(o.col || ['#34AA32', '#2AA334', '#44AE30', '#5CA66C'][Math.floor(r() * 4)], b), tc = K.bcol(o.trunk || '#904819', b);
    const sway = Math.sin((o.t || 0) * 1.3 + seed) * s * .012;
    const th = s * (kind === 'tall' ? 1.05 : .75), tw = s * .14;
    K.shadow(ctx, x, y, s * .45, s * .07, .14);
    // trunk
    ctx.beginPath(); ctx.moveTo(x - tw * .6, y); ctx.lineTo(x - tw * .4, y - th); ctx.lineTo(x + tw * .4, y - th); ctx.lineTo(x + tw * .6, y); ctx.closePath();
    if (b > .5) { ctx.beginPath(); ctx.rect(x - tw / 2, y - th, tw, th); }
    fillStroke(ctx, tc, lw);
    if (b <= .5) { seg(ctx, x, y - th * .55, x + tw * 1.3, y - th * .8, lw * 1.6, INK); seg(ctx, x, y - th * .55, x + tw * 1.3, y - th * .8, lw * .9, tc); }
    const cy = y - th - s * (kind === 'tall' ? .32 : .28);
    ctx.save(); ctx.translate(sway, 0);
    if (b > .5) {
      const q = s * .26;
      ctx.beginPath(); ctx.rect(x - q * 2, cy - q * .5, q * 4, q * 1.6); ctx.rect(x - q * 1.5, cy - q * 1.5, q * 3, q); ctx.rect(x - q * .8, cy - q * 2.3, q * 1.6, q * .8);
      ctx.lineWidth = lw * 2; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
      ctx.fillStyle = darken(col, .12); ctx.fillRect(x - q * 2, cy + q * .7, q * 4, q * .4);
      K.studs(ctx, x - q * .8, cy - q * 2.3, q * 1.6, col, 1);
    } else if (kind === 'topiary') {
      const rr = s * .34; ctx.restore(); ctx.save();
      rrect(ctx, x - s * .28, y - s * .22, s * .56, s * .22, 6 * U); fillStroke(ctx, K.bcol(o.pot || '#C06737', b), lw);
      K.scallop(ctx, x - s * .28, x + s * .28, y - s * .22, s * .035, K.bcol('#FFF6E0', b), { local: true, lw: L3 });
      for (const [yy, r0] of [[cy + s * .05, rr], [cy - rr * 1.25, rr * .62]]) {
        circle(ctx, x + sway, yy, r0); const g = ctx.createRadialGradient(x + sway - r0 * .35, yy - r0 * .4, r0 * .1, x + sway, yy, r0); g.addColorStop(0, lighten(col, .14)); g.addColorStop(1, darken(col, .08)); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
        ctx.beginPath(); ctx.arc(x + sway, yy, r0 * .8, Math.PI * 1.1, Math.PI * 1.9); K.stitch(ctx, rgba('#FFFFFF', .7), 2.2 * U, .7);
      }
    } else if (kind === 'pine') {
      for (let i = 0; i < 3; i++) { const yy = cy + s * .35 - i * s * .32, ww = s * (.55 - i * .12); ctx.beginPath(); ctx.moveTo(x - ww, yy); ctx.lineTo(x, yy - s * .5); ctx.lineTo(x + ww, yy); ctx.closePath(); fillStroke(ctx, i % 2 ? lighten(col, .05) : col, lw); }
    } else {
      const cs = kind === 'tall'
        ? [[x, cy - s * .25, s * .36], [x - s * .2, cy + s * .05, s * .3], [x + s * .22, cy + s * .02, s * .3], [x, cy + s * .2, s * .28]]
        : [[x - s * .25, cy + s * .05, s * .27], [x + s * .26, cy + s * .04, s * .26], [x, cy - s * .16, s * .34], [x - s * .05, cy + s * .14, s * .27]];
      K.blob(ctx, cs, col, lw);
      // inner shade + highlight puffs
      ctx.save(); ctx.beginPath(); for (const [a, bb, rr2] of cs) { ctx.moveTo(a + rr2, bb); ctx.arc(a, bb, rr2, 0, TAU); } ctx.clip();
      ctx.fillStyle = darken(col, .1); circle(ctx, x + s * .12, cy + s * .42, s * .42); ctx.fill();
      ctx.fillStyle = rgba(lighten(col, .3), .7); ellipse(ctx, x - s * .12, cy - s * .26, s * .14, s * .08, -.4); ctx.fill();
      ctx.restore();
      if (o.apples) for (let i = 0; i < 5; i++) { circle(ctx, x + (r() - .5) * s * .7, cy + (r() - .4) * s * .5, s * .035); fillStroke(ctx, '#C02014', L3); }
    }
    ctx.restore();
  };
  // bush(ctx, x, y, w, h, seed, o) hedge / bush standing on (x, y) centre-bottom. o: { col, flowers, b }
  K.bush = (ctx, x, y, w, h, seed = 1, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#35A72C', b), r = rng(seed * 5 + 9);
    if (b > .5) { panel(ctx, x - w / 2, y - h, w, h, col, { r: 3 * U, lw: L2 }); K.studs(ctx, x - w / 2, y - h, w, col, 1); return; }
    const n = Math.max(2, Math.round(w / (h * .8))), cs = [];
    for (let i = 0; i < n; i++) cs.push([x - w / 2 + w * (i + .5) / n, y - h * (.5 + r() * .15), h * (.5 + r() * .12)]);
    ctx.save(); ctx.beginPath(); ctx.rect(x - w, y - h * 3, w * 2, h * 3); ctx.clip();
    K.blob(ctx, cs.concat([[x, y + h * .2, 0.1]]), col, L2);
    ctx.beginPath(); ctx.rect(x - w / 2 + 2 * U, y - h * .5, w - 4 * U, h * .5); ctx.fillStyle = col; ctx.fill();
    ctx.fillStyle = rgba(lighten(col, .3), .6); for (const [cx, cy, rr2] of cs) { ellipse(ctx, cx - rr2 * .3, cy - rr2 * .45, rr2 * .3, rr2 * .14, -.3); ctx.fill(); }
    if (o.flowers) { const fc = o.flowers === true ? ['#CF7B94', '#CFB553', '#FFFFFF', '#CF3624'] : [o.flowers]; for (let i = 0; i < n * 3; i++) { const fx = x - w / 2 + r() * w, fy = y - h * (.3 + r() * .6); circle(ctx, fx, fy, 6 * U); fillStroke(ctx, fc[i % fc.length], 1.6 * U); circle(ctx, fx, fy, 2.2 * U); ctx.fillStyle = '#C89734'; ctx.fill(); } }
    ctx.restore();
    seg(ctx, x - w / 2, y, x + w / 2, y, L2, INK);
  };
  // fence(ctx, x0, x1, y, h, o) fence standing on y (round-top pickets, stitched boards). o: { kind: 'picket'|'iron'|'wood', col, b, gap }
  K.fence = (ctx, x0, x1, y, h, o = {}) => {
    const b = o.b || 0, kind = o.kind || 'picket', col = K.bcol(o.col || (kind === 'iron' ? '#34346A' : kind === 'wood' ? '#CCA97A' : '#FFFDF5'), b);
    const pw = o.pw || (kind === 'iron' ? 16 * U : kind === 'wood' ? 70 * U : 34 * U), gap = o.gap ?? (kind === 'iron' ? 34 * U : kind === 'wood' ? 4 * U : 18 * U), lw = o.lw ?? L3;
    const start = Math.floor((x0 - CX) / (pw + gap)) * (pw + gap) + CX;
    ctx.lineJoin = 'round';
    // rails
    const rails = kind === 'iron' ? [.12, .78] : [.25, .7];
    for (const rk of rails) { const ry = y - h * rk; rrect(ctx, x0, ry - 7 * U, x1 - x0, 14 * U, 3 * U); fillStroke(ctx, kind === 'picket' ? darken(col, .06) : col, lw); }
    ctx.beginPath();
    for (let x = start; x < x1; x += pw + gap) {
      if (kind === 'picket' && b <= .5) { ctx.moveTo(x, y); ctx.lineTo(x, y - h + pw / 2); ctx.arc(x + pw / 2, y - h + pw / 2, pw / 2, Math.PI, 0); ctx.lineTo(x + pw, y); ctx.closePath(); }
      else if (kind === 'iron' && b <= .5) { ctx.rect(x, y - h * .92, pw, h * .92); ctx.moveTo(x - pw * .4, y - h * .92); ctx.lineTo(x + pw / 2, y - h * 1.04); ctx.lineTo(x + pw * 1.4, y - h * .92); ctx.closePath(); }
      else if (kind === 'wood' && b <= .5) { ctx.moveTo(x, y); ctx.lineTo(x, y - h + pw * .3); ctx.quadraticCurveTo(x + pw * .5, y - h - pw * .12, x + pw, y - h + pw * .3); ctx.lineTo(x + pw, y); ctx.closePath(); }
      else ctx.rect(x, y - h, pw, h);
    }
    const g = ctx.createLinearGradient(0, y - h, 0, y); g.addColorStop(0, lighten(col, .06)); g.addColorStop(1, darken(col, .1));
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
    if (kind === 'wood' && b <= .5) { ctx.beginPath(); for (let x = start; x < x1; x += pw + gap) { ctx.moveTo(x + 9 * U, y - h + pw * .35); ctx.lineTo(x + 9 * U, y - 10 * U); ctx.moveTo(x + pw - 9 * U, y - h + pw * .35); ctx.lineTo(x + pw - 9 * U, y - 10 * U); } K.stitch(ctx, rgba(K.THREAD, .85), 2.2 * U, .8); }
    if (b > .5) K.studs(ctx, x0, y - h, x1 - x0, col, (b - .5) * 2);
    if (kind === 'picket') { const rk = rails[1], ry = y - h * rk; rrect(ctx, x0, ry - 7 * U, x1 - x0, 14 * U, 3 * U); fillStroke(ctx, darken(col, .02), lw); }
  };
  // doghouse(ctx, x, y, s, o) little coral doghouse standing on (x, y); s = width. o: { col, roof, name (stitched label), star (Patch star), b }
  K.doghouse = (ctx, x, y, s, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#C84F44', b), rc = K.bcol(o.roof || '#FFF6EA', b), h = s * .72;
    K.shadow(ctx, x, y, s * .6, s * .08, .16);
    panel(ctx, x - s / 2, y - h, s, h, col, { r: 4 * U * (1 - b), lw: L2 });
    ctx.beginPath(); for (let i = 1; i < 4; i++) { ctx.moveTo(x - s / 2, y - h * i / 4); ctx.lineTo(x + s / 2, y - h * i / 4); } ctx.lineWidth = L3; ctx.strokeStyle = rgba(INK, .3); ctx.stroke();
    // door
    ctx.beginPath(); const dw = s * .34; if (b > .5) ctx.rect(x - dw / 2, y - h * .62, dw, h * .62); else { ctx.moveTo(x - dw / 2, y); ctx.lineTo(x - dw / 2, y - h * .42); ctx.arc(x, y - h * .42, dw / 2, Math.PI, 0); ctx.lineTo(x + dw / 2, y); ctx.closePath(); }
    fillStroke(ctx, '#3A2031', L2);
    // roof
    const rh = s * .48;
    ctx.beginPath(); if (b > .5) { ctx.rect(x - s * .62, y - h - rh * .6, s * 1.24, rh * .6); } else { ctx.moveTo(x - s * .66, y - h + 8 * U); ctx.lineTo(x, y - h - rh); ctx.lineTo(x + s * .66, y - h + 8 * U); ctx.closePath(); }
    fillStroke(ctx, rc, L2);
    if (b <= .5) { ctx.beginPath(); ctx.moveTo(x - s * .52, y - h + 2 * U); ctx.lineTo(x, y - h - rh * .78); ctx.lineTo(x + s * .52, y - h + 2 * U); ctx.closePath(); fillStroke(ctx, col, L3); }
    if (o.star && b <= .5) K.patchStar(ctx, x, y - h - rh * .5, s * .1, { b });
    if (o.name) { rrect(ctx, x - s * .24, y - h * .98, s * .48, s * .12, 8 * U); fillStroke(ctx, '#FFF6E0', L3); K.stitchRect(ctx, x - s * .24, y - h * .98, s * .48, s * .12, 8 * U, '#C06737', { in: 4 * U, lw: 1.6 * U, dash: .5 }); text(ctx, o.name, x, y - h * .98 + s * .06, s * .07, INK, INK, 0, UIF, 700); }
    if (b <= .5) { ctx.beginPath(); ctx.moveTo(x - s / 2 + 9 * U, y - h + 10 * U); ctx.lineTo(x - s / 2 + 9 * U, y - 8 * U); ctx.moveTo(x + s / 2 - 9 * U, y - h + 10 * U); ctx.lineTo(x + s / 2 - 9 * U, y - 8 * U); K.stitch(ctx, K.THREAD, 2.2 * U, .7); }
  };

  // ---------------------------------------------------------------- windows
  // scenery(ctx, cam, t, R, box, kind, o) what is seen through a window in world box {x, y, w, h} (wall coords).
  //   kind: 'garden' | 'street' | 'trees' | 'city' | 'yard' | fn(ctx, cam, t, R, box). Draws at depths .1-.55.
  K.scenery = (ctx, cam, t, R, box, kind = 'garden', o = {}) => {
    if (typeof kind === 'function') { kind(ctx, cam, t, R, box); return; }
    const hy = box.y + box.h * (o.horizon ?? .64), x0 = box.x - box.w * 1.6, x1 = box.x + box.w * 2.6, b = R.skyB, oc = R.oc;
    K.skyFill(ctx, cam, R, box.y - box.h * .4, hy, .1);
    K.skyBodies(ctx, cam, t, R, box, { clouds: o.clouds ?? (R.tod.night >= 1 ? 1 : 2), seed: o.seed });
    const seed = (o.seed || R.seed) + 7;
    if (kind === 'city') {
      applyCam(ctx, cam, .3);
      const r = rng(seed);
      for (let x = x0; x < x1;) {
        const bw = (90 + r() * 120) * U, bh = box.h * (.25 + r() * .45), c = R.tod.night >= 1 ? '#121C66' : oc('#6186B5');
        ctx.fillStyle = c; ctx.fillRect(x, hy - bh, bw - 8 * U, bh + box.h);
        ctx.fillStyle = R.tod.night >= .4 ? '#CFA63E' : 'rgba(255,255,255,.5)';
        for (let yy = hy - bh + 16 * U; yy < hy; yy += 34 * U) for (let xx = x + 12 * U; xx < x + bw - 24 * U; xx += 28 * U) if (r() < (R.tod.night >= .4 ? .45 : .3)) ctx.fillRect(xx, yy, 12 * U, 16 * U);
        x += bw;
      }
      return;
    }
    applyCam(ctx, cam, .28);
    K.hills(ctx, x0, x1, hy, box.h * .16, oc(b > .5 ? '#48B32D' : '#7CCF5C'), seed, { b });
    applyCam(ctx, cam, .36);
    if (kind === 'street') {
      const r = rng(seed);
      for (let x = x0; x < x1;) { const w = (230 + r() * 120) * U; K.house(ctx, x + w / 2, hy + box.h * .1, w * .86, box.h * (.28 + r() * .1), Math.floor(seed * 10 + x), { b, lit: R.tod.night >= .4 ? .6 : 0, far: true, oc }); x += w; }
      ctx.fillStyle = oc('#5CB136'); ctx.fillRect(x0, hy + box.h * .1, x1 - x0, box.h * 3);
      ctx.fillStyle = oc('#767B8F'); ctx.fillRect(x0, hy + box.h * .2, x1 - x0, box.h * 3);
      return;
    }
    K.treeLine(ctx, x0, x1, hy + box.h * .02, box.h * .2, oc('#4FAD44'), seed, b);
    applyCam(ctx, cam, .48);
    const gy = hy + box.h * .1;
    ctx.fillStyle = oc(b > .5 ? '#8ADB58' : '#6FCC4E'); ctx.fillRect(x0, gy - box.h * .02, x1 - x0, box.h * 4);
    if (kind === 'garden' || kind === 'yard') {
      K.fence(ctx, x0, x1, gy + box.h * .02, box.h * .2, { kind: 'picket', col: oc('#FFFDF7'), b, lw: L3 });
      K.bush(ctx, box.x + box.w * .12, gy + box.h * .05, box.w * .3, box.h * .13, seed, { col: oc('#2DA129'), flowers: R.tod.night < .5, b });
      K.bush(ctx, box.x + box.w * .92, gy + box.h * .06, box.w * .34, box.h * .15, seed + 2, { col: oc('#2FA32A'), flowers: R.tod.night < .5, b });
      if (o.doghouse !== false) K.doghouse(ctx, box.x + box.w * (o.dogX ?? .3), gy + box.h * .2, box.w * .2, { col: oc('#C84F44'), roof: oc('#FFF6EA'), b });
      applyCam(ctx, cam, .55);
      K.tree(ctx, box.x + box.w * (o.treeX ?? .84), gy + box.h * .22, box.h * .62, seed + 4, { col: oc('#31A730'), trunk: oc('#904819'), t, b });
    } else if (kind === 'trees') {
      applyCam(ctx, cam, .55);
      K.tree(ctx, box.x + box.w * .25, gy + box.h * .3, box.h * .7, seed + 1, { col: oc('#34AA32'), trunk: oc('#904819'), t, b, apples: true });
      K.tree(ctx, box.x + box.w * 1.05, gy + box.h * .3, box.h * .8, seed + 3, { col: oc('#2AA334'), trunk: oc('#904819'), t, b });
      K.fence(ctx, x0, x1, gy + box.h * .3, box.h * .12, { kind: 'picket', col: oc('#FFFDF7'), b, lw: L3 });
    }
  };
  // curtains(ctx, x, y, w, h, col, open, o) two drapes hanging from a rod at y across [x, x + w]
  //   open 0 (closed) .. 1 (tied back). o: { b, t, tie (band + button), rod, valance, pattern: 'gingham'|'dots', pcol, thread }
  K.curtains = (ctx, x, y, w, h, col, open = 1, o = {}) => {
    const b = o.b || 0, c = K.bcol(col, b), dk = darken(c, .16), lt = lighten(c, .1), t = o.t || 0;
    const pwC = w / 2 + 6 * U, pwO = w * .17, pw = lerp(pwC, pwO, open);
    for (const side of [-1, 1]) {
      const ox = side < 0 ? x : x + w, dir = -side;            // dir points toward the window centre
      const inner = ox + dir * pw, tieY = y + h * .58, pinch = open > .05 ? lerp(1, .52, smooth(clamp(open * 1.5))) : 1;
      const sway = Math.sin(t * 1.1 + side) * 3 * U;
      ctx.beginPath(); ctx.moveTo(ox - dir * 10 * U, y);
      ctx.lineTo(inner, y);
      if (b > .5) { ctx.lineTo(ox + dir * pw * pinch, y + h); }
      else { ctx.quadraticCurveTo(inner + dir * 4 * U, tieY - h * .25, ox + dir * pw * pinch, tieY); ctx.quadraticCurveTo(ox + dir * pw * (pinch + .1) + sway, y + h * .82, ox + dir * pw * lerp(pinch, 1, .5) + sway, y + h); }
      // wavy hem back to the outer edge
      const hx0 = ox + dir * pw * (b > .5 ? pinch : lerp(pinch, 1, .5)) + (b > .5 ? 0 : sway), n = 4;
      for (let i = 1; i <= n; i++) { const xx = lerp(hx0, ox - dir * 10 * U, i / n); ctx.quadraticCurveTo(lerp(hx0, ox - dir * 10 * U, (i - .5) / n), y + h + (b > .5 ? 0 : 10 * U), xx, y + h); }
      ctx.closePath();
      const g = ctx.createLinearGradient(ox - dir * 10 * U, 0, inner, 0), folds = 5;
      for (let i = 0; i <= folds * 2; i++) g.addColorStop(i / (folds * 2), i % 2 ? lt : (i % 4 === 0 ? dk : c));
      ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = L2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      if (o.pattern) { ctx.save(); ctx.clip(); const bx = Math.min(ox, inner) - 30 * U, bw = Math.abs(inner - ox) + 60 * U + w * .2; if (o.pattern === 'gingham') K.gingham(ctx, bx - w * .1, y, bw, h + 20 * U, o.pcol || '#FFFFFF', 18 * U, .4); else K.polka(ctx, bx - w * .1, y, bw, h + 20 * U, o.pcol || 'rgba(255,255,255,.75)', 34 * U, 5 * U); ctx.restore(); }
      { ctx.beginPath(); const sx0 = ox - dir * 10 * U + dir * 10 * U; ctx.moveTo(sx0, y + 8 * U); ctx.lineTo(sx0, y + h - 14 * U); K.stitch(ctx, o.thread || rgba(K.THREAD, .9), 2.2 * U, .7); }
      if (open > .05 && o.tie !== false) { const tx = ox + dir * pw * pinch; rrect(ctx, Math.min(ox, tx) - 4 * U, tieY - 9 * U, Math.abs(tx - ox) + 8 * U, 18 * U, 8 * U); fillStroke(ctx, K.bcol(o.tie || '#C69934', b), L3); K.button(ctx, (ox + tx) / 2, tieY, 13 * U, o.tie || '#C69934', { b, lw: L3 }); }
    }
    if (o.valance) { const vc = K.bcol(o.valance, b); ctx.beginPath(); ctx.moveTo(x - 14 * U, y - 6 * U); ctx.lineTo(x + w + 14 * U, y - 6 * U); ctx.lineTo(x + w + 14 * U, y + 40 * U); const n = Math.max(3, Math.round(w / (80 * U))); for (let i = n; i > 0; i--) { const xa = x - 14 * U + (w + 28 * U) * i / n, xb = x - 14 * U + (w + 28 * U) * (i - 1) / n; ctx.quadraticCurveTo((xa + xb) / 2, y + 70 * U, xb, y + 40 * U); } ctx.closePath(); fillStroke(ctx, vc, L2); ctx.beginPath(); ctx.moveTo(x - 4 * U, y + 14 * U); ctx.lineTo(x + w + 4 * U, y + 14 * U); K.stitch(ctx, K.THREAD, 2.2 * U, .7); }
    if (o.rod !== false) { const rc = K.bcol(o.rod || '#AC741F', b); rrect(ctx, x - 30 * U, y - 12 * U, w + 60 * U, 12 * U, 6 * U); fillStroke(ctx, rc, L3); circle(ctx, x - 32 * U, y - 6 * U, 11 * U); fillStroke(ctx, rc, L3); circle(ctx, x + w + 32 * U, y - 6 * U, 11 * U); fillStroke(ctx, rc, L3); }
  };
  // window(ctx, cam, t, R, x, y, w, h, o) wall window (top-left x, y in wall coords) with the outdoors behind.
  //   Call with the wall transform applied (depth o.p, default SETKIT.PW).
  //   o: { view: 'garden'|'street'|'trees'|'city'|fn, frame col, panes [cols, rows], curtains: {col, open, valance, tie} | false,
  //        sill, awning (true = teal/cream scallops; awningCols), thread, b, seed, doghouse }  -> { glass: [x, y, w, h] }  (arch-top)
  K.window = (ctx, cam, t, R, x, y, w, h, o = {}) => {
    const b = o.b ?? R.bp(x + w / 2, y + h / 2), p = o.p ?? K.PW, fc = K.bcol(o.frame || '#FFFBF2', b), fr = 20 * U;
    const gx = x + fr, gy = y + fr, gw = w - 2 * fr, gh = h - 2 * fr;
    // casing shadow + arch-top frame
    ctx.fillStyle = rgba(INK, .1); K.archPath(ctx, x + 8 * U, y + 10 * U, w, h, b); ctx.fill();
    K.archPanel(ctx, x, y, w, h, fc, { b, lw: L2 });
    // outdoors
    ctx.save(); K.archPath(ctx, gx, gy, gw, gh, b); ctx.clip();
    K.scenery(ctx, cam, t, Object.assign({}, R, { skyB: Math.max(R.skyB, b * .8) }), { x: gx, y: gy, w: gw, h: gh }, o.view || 'garden', { seed: o.seed, doghouse: o.doghouse, dogX: o.dogX, treeX: o.treeX });
    ctx.restore();
    applyCam(ctx, cam, p);
    // glass tint + glare + mullions (clipped to the arch)
    ctx.save(); K.archPath(ctx, gx, gy, gw, gh, b); ctx.clip();
    ctx.fillStyle = R.tod.night >= 1 ? 'rgba(20,24,70,.15)' : 'rgba(200,235,255,.12)'; ctx.fillRect(gx, gy, gw, gh);
    ctx.fillStyle = `rgba(255,255,255,${R.tod.night >= 1 ? .06 : .2})`;
    for (const [a0, a1] of [[.1, .32], [.4, .47]]) { ctx.beginPath(); ctx.moveTo(gx + gw * a0, gy + gh); ctx.lineTo(gx + gw * a0 + gh * .6, gy); ctx.lineTo(gx + gw * a1 + gh * .6, gy); ctx.lineTo(gx + gw * a1, gy + gh); ctx.fill(); }
    const [nc, nr] = o.panes || [2, 2], mw = 14 * U, ar = Math.min(gw / 2, gh * .5);
    for (let i = 1; i < nc; i++) { const mx = gx + gw * i / nc; panel(ctx, mx - mw / 2, gy - 2 * U, mw, gh + 4 * U, fc, { r: 0, lw: L3, flat: true }); }
    for (let j = 1; j < nr; j++) { const my = gy + ar + (gh - ar) * (j - 1) / (nr - 1); panel(ctx, gx - 2 * U, my - mw / 2, gw + 4 * U, mw, fc, { r: 0, lw: L3, flat: true }); }
    ctx.restore();
    K.archPath(ctx, gx, gy, gw, gh, b); ctx.lineWidth = L2; ctx.strokeStyle = INK; ctx.stroke();
    // stitched seam around the frame
    if (b <= .5) { K.archPath(ctx, x + 9 * U, y + 9 * U, w - 18 * U, h - 18 * U, b); K.stitch(ctx, o.thread || darken(fc, .28), 2.2 * U, .7); }
    // sill with a little scalloped apron
    if (o.sill !== false) { K.scallop(ctx, x - 6 * U, x + w + 6 * U, y + h + 26 * U, 14 * U, fc, { b, local: true }); K.cube(ctx, x - 22 * U, y + h + 26 * U, w + 44 * U, 22 * U, 10 * U, fc, { b, lw: L2, vx: x + w / 2 }); }
    if (o.awning) {
      const ac = o.awningCols || ['#4EA29A', '#FFF6E0'], n = Math.max(4, Math.round(w / (60 * U))), ah = 70 * U;
      for (let i = 0; i < n; i++) {
        const xa = x - 20 * U + (w + 40 * U) * i / n, xb = x - 20 * U + (w + 40 * U) * (i + 1) / n;
        ctx.beginPath(); ctx.moveTo(xa, y - 14 * U); ctx.lineTo(xb, y - 14 * U); ctx.lineTo(xb, y + ah - 20 * U);
        if (b > .5) ctx.lineTo(xa, y + ah - 20 * U); else ctx.arc((xa + xb) / 2, y + ah - 20 * U, (xb - xa) / 2, 0, Math.PI);
        ctx.closePath(); fillStroke(ctx, K.bcol(ac[i % 2], b), L3);
      }
      rrect(ctx, x - 26 * U, y - 26 * U, w + 52 * U, 16 * U, 6 * U); fillStroke(ctx, K.bcol(darken(ac[0], .15), b), L3);
      ctx.beginPath(); ctx.moveTo(x - 16 * U, y + 4 * U); ctx.lineTo(x + w + 16 * U, y + 4 * U); K.stitch(ctx, K.THREAD, 2 * U, .7);
    }
    if (o.curtains) {
      const c = o.curtains; K.curtains(ctx, x - (c.over ?? 70 * U), y - 34 * U, w + 2 * (c.over ?? 70 * U), (c.drop ?? h + 90 * U), c.col || '#5390C5', c.open ?? 1, { b, t, valance: c.valance, tie: c.tie, rod: c.rod, pattern: c.pattern, pcol: c.pcol });
    }
    return { glass: [gx, gy, gw, gh], b };
  };
  // windowLight(ctx, F, R, x, w, o) floor light patch + soft shaft for a wall window spanning [x, x + w]
  //   (window glass top gy and bottom gb in wall coords at depth pw). Draw on the floor pass (screen space).
  K.windowLight = (ctx, F, R, cam, x, w, gy, gb, o = {}) => {
    const td = R.tod; if (td.night >= 1 && !o.moon) return;
    const a = (o.a ?? 1) * td.la, skew = td.skew * 260 * U * (o.skew ?? 1), pw = o.p ?? K.PW;
    const va = o.va ?? .25, vb = o.vb ?? (1.05 + (gb - gy) / (900 * U));
    K.patchF(ctx, F, x, x + w, va, vb, skew, td.light, a, o.panes || 2);
    if (o.beam !== false) {
      const tl = toScreen(cam, x, gy, pw), tr = toScreen(cam, x + w, gy, pw), bl = toScreen(cam, x, gb, pw), br = toScreen(cam, x + w, gb, pw);
      const ua = F.u(x, 0), ub = F.u(x + w, 0), fl = F(ua + skew * vb, vb), fr2 = F(ub + skew * vb, vb), nl = F(ua + skew * va, va), nr = F(ub + skew * va, va);
      const pts = skew >= 0 ? [tl, tr, br, nr, fr2, fl] : [tr, tl, bl, nl, fl, fr2];
      K.beam(ctx, pts, tl[1], fl[1], td.light, a * .55);
    }
  };

  // ---------------------------------------------------------------- doors
  // door(ctx, x, yB, w, h, o) panel door in a wall, centre x, bottom yB. Swings toward the camera.
  //   o: { open 0..1, col, casing, beyond (colour behind) | fn(ctx, x, y, w, h), light (warm spill colour), hinge: 'left'|'right',
  //        window (bool: round porthole; else a sewn heart patch, o.patch col), sign (stitched label), b, knob (button col), thread }  (arch-top)
  K.door = (ctx, x, yB, w, h, o = {}) => {
    const b = o.b || 0, open = clamp(o.open || 0), col = K.bcol(o.col || '#FFFFFF', b), cas = K.bcol(o.casing || '#FFFBF2', b);
    const cw = 22 * U, x0 = x - w / 2, yT = yB - h, ah = b > .5 ? 0 : w * .5;          // arch rise
    K.archPanel(ctx, x0 - cw, yT - cw, w + 2 * cw, h + cw, cas, { b, lw: L2 });
    if (b <= .5) { K.archPath(ctx, x0 - cw + 8 * U, yT - cw + 8 * U, w + 2 * cw - 16 * U, h + cw - 8 * U, b); K.stitch(ctx, o.thread || darken(cas, .25), 2.2 * U, .7); }
    // opening
    ctx.save(); K.archPath(ctx, x0, yT, w, h, b); ctx.clip();
    if (typeof o.beyond === 'function') o.beyond(ctx, x0, yT, w, h);
    else {
      const bc = o.beyond || '#766090', g = ctx.createLinearGradient(0, yT, 0, yB); g.addColorStop(0, darken(bc, .25)); g.addColorStop(1, bc);
      ctx.fillStyle = g; ctx.fillRect(x0, yT, w, h);
      ctx.fillStyle = darken(bc, .15); ctx.fillRect(x0, yB - h * .18, w, h * .18);
      if (o.light) { const gl = ctx.createLinearGradient(0, yT, 0, yB); gl.addColorStop(0, rgba(o.light, .25)); gl.addColorStop(1, rgba(o.light, .75)); ctx.fillStyle = gl; ctx.fillRect(x0, yT, w, h); }
    }
    ctx.restore();
    K.archPath(ctx, x0, yT, w, h, b); ctx.lineWidth = L2; ctx.strokeStyle = INK; ctx.stroke();
    // leaf (arch-topped, swings toward the camera)
    const hinge = o.hinge === 'right' ? 1 : -1, hx = x + hinge * w / 2, dir = -hinge;
    const a = open * 1.5, cw2 = Math.cos(a), sw = Math.sin(a), dh = h * .07 * sw;
    const fx = hx + dir * w * cw2, ys = yT + ah;
    const HT = [hx, ys], HB = [hx, yB], FT = [fx, ys - dh * .55], FB = [fx, yB + dh * .45];
    const P = (s, tt) => [lerp(lerp(HT[0], FT[0], s), lerp(HB[0], FB[0], s), tt), lerp(lerp(HT[1], FT[1], s), lerp(HB[1], FB[1], s), tt)];
    const leafPath = (inset = 0) => {
      const A = P(inset, 0), B2 = P(1 - inset, 0), Cc = P(1 - inset, 1), D = P(inset, 1), k = 1.33 * ah * (1 - inset * 2);
      ctx.beginPath(); ctx.moveTo(D[0], D[1] - inset * 150 * U); ctx.lineTo(A[0], A[1]);
      if (ah > 0) ctx.bezierCurveTo(A[0], A[1] - k, B2[0], B2[1] - k, B2[0], B2[1]); else ctx.lineTo(B2[0], B2[1]);
      ctx.lineTo(Cc[0], Cc[1] - inset * 150 * U); ctx.closePath();
    };
    const lc = mixc(col, '#A387A1', sw * .35);
    if (Math.abs(fx - hx) > 2 * U || open < .5) {
      leafPath(0); const g = ctx.createLinearGradient(0, yT, 0, yB); g.addColorStop(0, lighten(lc, .05)); g.addColorStop(1, darken(lc, .07)); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = L2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      // stitched seam around the leaf
      if (b <= .5 && Math.abs(fx - hx) > 60 * U) { leafPath(.07); K.stitch(ctx, o.thread || rgba(K.THREAD, .9), 2.2 * U, .7); }
      // panels: round porthole window (or a sewn heart patch) + a lower arch panel
      const pc = P(.5, .1);
      const pr = Math.abs(fx - hx) * .22;
      if (pr > 8 * U) {
        if (o.window) { ctx.save(); ctx.translate(pc[0], pc[1]); ctx.scale(Math.max(.15, Math.abs(cw2)), 1); circle(ctx, 0, 0, pr); ctx.restore(); fillStroke(ctx, o.winCol || '#79B1CA', L3); }
        else K.patch(ctx, pc[0], pc[1], pr * .8, 'heart', o.patch || '#C84F44', { b });
      }
      const q = [P(.18, .5), P(.82, .5), P(.82, .9), P(.18, .9)]; pathPts(ctx, q); ctx.fillStyle = rgba(darken(lc, .3), .1); ctx.fill(); ctx.lineWidth = L3; ctx.strokeStyle = rgba(INK, .45); ctx.stroke();
      if (o.sign) { const c = P(.5, .32), s0 = P(.25, .32), s1 = P(.75, .32); const sw2 = Math.abs(s1[0] - s0[0]); if (sw2 > 20 * U) { rrect(ctx, c[0] - sw2 / 2, c[1] - 20 * U, sw2, 40 * U, 10 * U); fillStroke(ctx, '#FFF6E0', L3); K.stitchRect(ctx, c[0] - sw2 / 2, c[1] - 20 * U, sw2, 40 * U, 10 * U, '#C06737', { in: 5 * U, lw: 1.8 * U }); text(ctx, o.sign, c[0], c[1] + 1 * U, Math.min(24 * U, sw2 * .18), INK, INK, 0, UIF, 700); } }
      // knob: a big sewing button
      const kp = P(.86, .55); K.button(ctx, kp[0], kp[1], 13 * U * Math.max(.4, cw2 + .3), o.knob || K.GOLD, { b, lw: L3 });
      // edge thickness when swung
      if (sw > .1) { pathPts(ctx, [FT, [FT[0] + dir * 14 * U * sw, FT[1] + 4 * U], [FB[0] + dir * 14 * U * sw, FB[1] - 2 * U], FB]); fillStroke(ctx, darken(col, .2), L3); }
    }
    if (b > .5) K.studs(ctx, x0 - cw, yT - cw, w + 2 * cw, cas, (b - .5) * 2);
    return { x0, yT, w, h };
  };
  // doorLight(ctx, F, x, w, open, col, a) warm light spilling out of an open door across the floor (screen space)
  K.doorLight = (ctx, F, x, w, open, col = '#CF9C4B', a = .35) => {
    if (open <= .02) return;
    const ua = F.u(x - w / 2, 0), ub = F.u(x + w / 2, 0), sp = (ub - ua) * .8 * open;
    SCREEN(ctx); ctx.save(); ctx.globalCompositeOperation = 'screen';
    const s0 = F(ua, 0), s1 = F(ua, 1.6), g = ctx.createLinearGradient(0, s0[1], 0, s1[1]); g.addColorStop(0, rgba(col, a * open)); g.addColorStop(1, rgba(col, 0));
    ctx.beginPath(); K.polyF(ctx, F, [[ua + 4 * U, 0], [ub - 4 * U, 0], [ub + sp, 1.6], [ua - sp * .3, 1.6]]); ctx.fillStyle = g; ctx.fill(); ctx.restore();
  };

  // ---------------------------------------------------------------- lamps
  // lamp(ctx, x, y, o) lamp standing on (x, y). o: { kind: 'floor' (button base)|'table' (spool base)|'pendant' (yarn ball)|'desk', lit,
  //   col (shade / yarn), base, trim (shade scallop col), h, top (pendant ceiling y), b, t }
  //   -> { lx, ly } light centre
  K.lamp = (ctx, x, y, o = {}) => {
    const b = o.b || 0, kind = o.kind || 'floor', lit = !!o.lit, sc = K.bcol(o.col || '#CFA65A', b), metal = K.bcol(o.metal || '#AC741F', b);
    const shade = (cx, top, wT, wB, hh) => {
      ctx.beginPath();
      if (b > .5) ctx.rect(cx - wB / 2, top, wB, hh); else { ctx.moveTo(cx - wT / 2, top); ctx.lineTo(cx + wT / 2, top); ctx.lineTo(cx + wB / 2, top + hh); ctx.lineTo(cx - wB / 2, top + hh); ctx.closePath(); }
      const g = ctx.createLinearGradient(0, top, 0, top + hh); g.addColorStop(0, lit ? '#CFC194' : lighten(sc, .05)); g.addColorStop(1, lit ? '#CFAD4C' : darken(sc, .08));
      ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = L2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      if (b > .5) K.studs(ctx, cx - wB / 2, top, wB, sc, (b - .5) * 2);
      else { K.scallop(ctx, cx - wB / 2, cx + wB / 2, top + hh, Math.max(8 * U, wB / 14), o.trim || '#C84F44', { local: true }); ctx.beginPath(); ctx.moveTo(cx - wT / 2 + 6 * U, top + 10 * U); ctx.lineTo(cx + wT / 2 - 6 * U, top + 10 * U); K.stitch(ctx, rgba(darken(sc, .35), .7), 2 * U, .6); }
    };
    if (kind === 'floor') {
      const h = o.h || 440 * U, top = y - h;
      K.shadow(ctx, x, y, 60 * U, 10 * U, .18);
      rrect(ctx, x - 6 * U, top + 80 * U, 12 * U, h - 86 * U, 4 * U); fillStroke(ctx, metal, L3);
      K.buttonTop(ctx, x, y - 14 * U, 52 * U, 14 * U, o.base || '#4EA29A', { b, thick: 8 * U });
      if (lit) { K.glow(ctx, x, top + 60 * U, 340 * U, '#CF9F3C', .5); _b_cone(ctx, x, top + 105 * U, 110 * U, 300 * U, 320 * U); }
      shade(x, top, 110 * U, 170 * U, 105 * U);
      return { lx: x, ly: top + 60 * U };
    }
    if (kind === 'table') {
      const h = o.h || 150 * U;
      K.spool(ctx, x, y, 56 * U, h * .5, '#C18F49', o.base || '#4EA29A', { b });
      if (lit) { K.glow(ctx, x, y - h * .78, 220 * U, '#CF9F3C', .5); }
      shade(x, y - h, 70 * U, 110 * U, h * .48);
      return { lx: x, ly: y - h * .78 };
    }
    if (kind === 'desk') {
      const h = o.h || 170 * U, d = o.dir || 1;
      ellipse(ctx, x, y - 6 * U, 40 * U, 10 * U); fillStroke(ctx, K.bcol(o.base || '#183DB6', b), L2);
      seg(ctx, x, y - 8 * U, x - d * 30 * U, y - h * .6, 14 * U, INK); seg(ctx, x, y - 8 * U, x - d * 30 * U, y - h * .6, 8 * U, K.bcol(o.base || '#183DB6', b));
      seg(ctx, x - d * 30 * U, y - h * .6, x + d * 40 * U, y - h, 14 * U, INK); seg(ctx, x - d * 30 * U, y - h * .6, x + d * 40 * U, y - h, 8 * U, K.bcol(o.base || '#183DB6', b));
      ctx.save(); ctx.translate(x + d * 40 * U, y - h); ctx.rotate(d * .5);
      ctx.beginPath(); ctx.moveTo(-26 * U, -8 * U); ctx.lineTo(26 * U, -8 * U); ctx.lineTo(48 * U, 46 * U); ctx.lineTo(-48 * U, 46 * U); ctx.closePath(); fillStroke(ctx, K.bcol(o.col || '#183DB6', b), L2);
      ctx.restore();
      if (lit) { K.glow(ctx, x + d * 70 * U, y - h + 60 * U, 230 * U, '#CFAD5A', .55); _b_cone(ctx, x + d * 75 * U, y - h + 40 * U, 70 * U, h - 40 * U, 200 * U); }
      return { lx: x + d * 60 * U, ly: y - h + 40 * U };
    }
    // pendant: hangs from o.top down to y (bottom of the shade)
    const top = o.top ?? y - 400 * U, sw2 = Math.sin((o.t || 0) * 1.2 + x * .01) * 2 * U;
    seg(ctx, x, top, x + sw2, y - 70 * U, 3 * U, INK);
    if (lit) { K.glow(ctx, x + sw2, y - 10 * U, 300 * U, '#CF9F3C', .45); _b_cone(ctx, x + sw2, y, 90 * U, o.coneH || 420 * U, o.coneW || 380 * U); }
    // yarn-ball pendant: a wound ball of yarn with a little cap, glowing warm when lit
    rrect(ctx, x + sw2 - 14 * U, y - 84 * U, 28 * U, 16 * U, 5 * U); fillStroke(ctx, K.bcol('#B67A30', b), L3);
    K.yarnBall(ctx, x + sw2, y - 36 * U, 42 * U, o.col || '#C84F44', { b, lit });
    return { lx: x + sw2, ly: y };
  };
  function _b_cone(ctx, x, y, w0, h, w1) {
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,224,150,.32)'); g.addColorStop(1, 'rgba(255,224,150,0)');
    ctx.beginPath(); ctx.moveTo(x - w0 / 2, y); ctx.lineTo(x + w0 / 2, y); ctx.lineTo(x + w1 / 2, y + h); ctx.lineTo(x - w1 / 2, y + h); ctx.closePath(); ctx.fillStyle = g; ctx.fill(); ctx.restore();
  }

  // ---------------------------------------------------------------- furniture
  // sofa(ctx, x, y, w, o) scalloped-back quilted sofa standing on floor y, centre x. Seat top sits 58 U above y (a sitting S0
  //   character with feet at y + 6 U lands on the cushion). o: { col, pillows: [cols] ([] = none), star (Patch star cushion, default on), thread, b, seats }
  //   -> { seats: [x...], seatY }
  K.sofa = (ctx, x, y, w, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#9267AD', b), dk = darken(col, .12), lt = lighten(col, .1), r = 1 - b, th = o.thread || K.THREAD;
    const seatTop = y - 58 * U, backTop = seatTop - 165 * U, armW = 72 * U, x0 = x - w / 2;
    K.shadow(ctx, x, y + 4 * U, w * .55, 22 * U, .2);
    // little bun feet
    for (const lx of [x0 + 34 * U, x0 + w - 34 * U]) { ellipse(ctx, lx, y - 8 * U, 15 * U, 11 * U); fillStroke(ctx, K.bcol('#B67A30', b), L3); }
    if (b > .5) K.studs(ctx, x0 + armW * .7, backTop, w - armW * 1.4, col, (b - .5) * 2);
    // scalloped quilted back
    const n = o.seats || (w > 600 * U ? 3 : 2), bx0 = x0 + armW * .55, bw = w - armW * 1.1, cw = (w - armW * 2) / n, seats = [];
    const backPath = () => {
      ctx.beginPath(); ctx.moveTo(bx0, seatTop + 30 * U);
      if (b > .5) { ctx.lineTo(bx0, backTop); ctx.lineTo(bx0 + bw, backTop); }
      else { const nb = n * 2 + 1, sw = bw / nb; ctx.lineTo(bx0, backTop + 34 * U); for (let i = 0; i < nb; i++) { const cx = bx0 + sw * (i + .5), up = i % 2 ? 22 * U : 36 * U; ctx.quadraticCurveTo(bx0 + sw * i, backTop + 34 * U - up * 1.6, cx, backTop + 34 * U - up); ctx.quadraticCurveTo(bx0 + sw * (i + 1), backTop + 34 * U - up * 1.6, bx0 + sw * (i + 1), backTop + 34 * U); } }
      ctx.lineTo(bx0 + bw, seatTop + 30 * U); ctx.closePath();
    };
    backPath(); { const g = ctx.createLinearGradient(0, backTop, 0, seatTop); g.addColorStop(0, lighten(col, .06)); g.addColorStop(1, dk); ctx.fillStyle = g; } ctx.fill(); ctx.lineWidth = L2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
    if (b <= .5) { ctx.save(); backPath(); ctx.clip(); K.quilt(ctx, bx0, backTop - 30 * U, bw, seatTop - backTop + 60 * U, 56 * U, rgba(th, .75), { tufts: darken(col, .25) }); ctx.restore(); }
    for (let i = 0; i < n; i++) seats.push(x0 + armW + cw * i + cw / 2);
    // seat base + cushions with seams
    panel(ctx, x0 + armW * .4, seatTop + 22 * U, w - armW * .8, y - 18 * U - seatTop - 22 * U, dk, { r: 12 * U * r + 2 * U * b, lw: L2 });
    for (let i = 0; i < n; i++) { const cx = x0 + armW + cw * i; panel(ctx, cx + 3 * U, seatTop - 10 * U, cw - 6 * U, 48 * U, lt, { r: 18 * U * r + 2 * U * b, lw: L2 }); if (b <= .5) K.stitchRect(ctx, cx + 3 * U, seatTop - 10 * U, cw - 6 * U, 48 * U, 18 * U, th, { in: 8 * U, dash: .7 }); }
    // round rolled arms with a sewn patch
    for (const [k, ax] of [[0, x0], [1, x0 + w - armW]]) {
      if (b > .5) K.studs(ctx, ax, seatTop - 62 * U, armW, col, (b - .5) * 2);
      panel(ctx, ax, seatTop - 62 * U, armW, y - 18 * U - seatTop + 62 * U, col, { r: 34 * U * r + 3 * U * b, lw: L2 });
      if (b <= .5) { K.stitchRect(ctx, ax, seatTop - 62 * U, armW, y - 18 * U - seatTop + 62 * U, 34 * U, th, { in: 9 * U, dash: .7 }); K.patch(ctx, ax + armW / 2, seatTop + 10 * U, 17 * U, k ? 'heart' : 'circle', k ? '#C84F44' : '#5390C5', { b }); }
    }
    // pillows: the gold Patch star cushion + a gingham one
    const pc = o.pillows || ['#C69B34', '#5390C5'];
    pc.forEach((c, i) => {
      const px = i === 0 ? x0 + armW + 44 * U : x0 + w - armW - 44 * U; ctx.save(); ctx.translate(px, seatTop - 52 * U); ctx.rotate((i ? 1 : -1) * .16 * r);
      rrect(ctx, -44 * U, -44 * U, 88 * U, 88 * U, 26 * U * r + 3 * U * b); fillStroke(ctx, K.bcol(i === 0 ? '#FFF6E0' : c, b), L2);
      if (i === 0) { if (o.star !== false) K.patchStar(ctx, 0, 0, 30 * U, { b }); else K.patch(ctx, 0, 0, 26 * U, 'heart', c, { b }); }
      else { ctx.save(); rrect(ctx, -44 * U, -44 * U, 88 * U, 88 * U, 26 * U * r); ctx.clip(); K.gingham(ctx, -44 * U, -44 * U, 88 * U, 88 * U, '#FFFFFF', 11 * U, .5); ctx.restore(); }
      if (b <= .5) K.stitchRect(ctx, -44 * U, -44 * U, 88 * U, 88 * U, 26 * U, i === 0 ? '#C06737' : th, { in: 8 * U, dash: .6, lw: 2 * U });
      ctx.restore();
    });
    return { seats, seatY: seatTop };
  };
  // armchair(ctx, x, y, w, o) single seat version of sofa
  K.armchair = (ctx, x, y, w, o = {}) => K.sofa(ctx, x, y, w, Object.assign({ seats: 1, pillows: [] }, o));
  // table(ctx, x, y, w, h, o) table standing on y (centre x). o: { col, top, d (top depth), cloth: false|'gingham'|'dots'|col, clothCol, check,
  //   star (Patch star on the cloth), button (true|col: giant button table top), b }
  //   -> { top: y of the tabletop front edge }
  K.table = (ctx, x, y, w, h, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#A3551A', b), tc = K.bcol(o.top || lighten(col, .12), b), d = o.d ?? 38 * U, th = 24 * U, yt = y - h;
    K.shadow(ctx, x, y + 2 * U, w * .55, 18 * U, .18);
    const lw2 = o.legW || 20 * U, inset = o.cloth ? 40 * U : 26 * U;
    for (const lx of [x - w / 2 + inset, x + w / 2 - inset - lw2]) { if (b > .5) { ctx.beginPath(); ctx.rect(lx, yt, lw2, h); } else { ctx.beginPath(); ctx.moveTo(lx, yt); ctx.lineTo(lx + lw2, yt); ctx.lineTo(lx + lw2 * .8, y); ctx.lineTo(lx + lw2 * .2, y); ctx.closePath(); } fillStroke(ctx, darken(col, .08), L2); }
    if (o.cloth) {
      const cc = o.cloth === 'gingham' || o.cloth === 'dots' ? K.bcol(o.clothCol || '#FFFFFF', b) : K.bcol(o.cloth, b), drop = o.drop ?? h * .45;
      pathPts(ctx, [[x - w / 2, yt], [x + w / 2, yt], [x + w / 2 - d * .4, yt - d], [x - w / 2 + d * .4, yt - d]]); fillStroke(ctx, cc, L2);
      ctx.save(); ctx.beginPath(); ctx.moveTo(x - w / 2 - 8 * U, yt); ctx.lineTo(x + w / 2 + 8 * U, yt); ctx.lineTo(x + w / 2 + 14 * U, yt + drop);
      const nn = Math.max(4, Math.round(w / (70 * U)));
      for (let i = nn; i > 0; i--) { const xa = x + w / 2 + 14 * U - (w + 28 * U) * i / nn, xb = x + w / 2 + 14 * U - (w + 28 * U) * (i - 1) / nn; ctx.quadraticCurveTo((xa + xb) / 2, yt + drop + (b > .5 ? 0 : 16 * U), xa, yt + drop); }
      ctx.closePath(); ctx.fillStyle = cc; ctx.fill(); ctx.lineWidth = L2; ctx.strokeStyle = INK; ctx.stroke();
      if (o.cloth === 'dots') { ctx.clip(); K.polka(ctx, x - w / 2 - 20 * U, yt, w + 40 * U, drop + 30 * U, K.bcol(o.check || '#5390C5', b), 44 * U, 8 * U); }
      if (o.cloth === 'gingham') {
        ctx.clip(); const gc = K.bcol(o.check || '#4EA29A', b), q = 30 * U; ctx.fillStyle = rgba(gc, .55);
        for (let xx = x - w / 2 - 20 * U; xx < x + w / 2 + 20 * U; xx += q * 2) ctx.fillRect(xx, yt - d, q, drop + d + 30 * U);
        for (let yy = yt; yy < yt + drop + 30 * U; yy += q * 2) ctx.fillRect(x - w / 2 - 20 * U, yy, w + 40 * U, q);
      }
      ctx.restore();
      if (b <= .5) { ctx.beginPath(); ctx.moveTo(x - w / 2 - 2 * U, yt + drop - 8 * U); ctx.lineTo(x + w / 2 + 2 * U, yt + drop - 8 * U); K.stitch(ctx, o.thread || '#C06737', 2.4 * U, .7); if (o.star) K.patchStar(ctx, x, yt + drop * .45, Math.min(34 * U, drop * .36), { b }); }
      if (o.cloth === 'gingham') { ctx.save(); pathPts(ctx, [[x - w / 2, yt], [x + w / 2, yt], [x + w / 2 - d * .4, yt - d], [x - w / 2 + d * .4, yt - d]]); ctx.clip(); const gc = K.bcol(o.check || '#4EA29A', b), q = 30 * U; ctx.fillStyle = rgba(gc, .45); for (let xx = x - w / 2; xx < x + w / 2; xx += q * 2) ctx.fillRect(xx, yt - d, q, d); ctx.restore(); }
      return { top: yt - d * .5, front: yt };
    }
    if (o.button) { // a giant 4-hole button as the table top
      K.buttonTop(ctx, x, yt - d * .5, w / 2 + 10 * U, d * .9, o.button === true ? (o.top || '#5390C5') : o.button, { b, thick: th, lw: L2 });
      return { top: yt - d * .5, front: yt };
    }
    // top slab with 3/4 face
    pathPts(ctx, [[x - w / 2, yt], [x + w / 2, yt], [x + w / 2 - d * .35, yt - d], [x - w / 2 + d * .35, yt - d]]); fillStroke(ctx, tc, L2);
    if (b > .5) K.studsTop(ctx, x - w / 2 + 20 * U, x + w / 2 - 20 * U, yt - d * .5 + 2 * U, tc, (b - .5) * 2, Math.min(5 * U, d * .15));
    panel(ctx, x - w / 2, yt, w, th, col, { r: 6 * U * (1 - b), lw: L2 });
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x - w / 2 + 12 * U, yt + 5 * U, w * .4, 4 * U);
    return { top: yt - d * .5, front: yt };
  };
  // chair(ctx, x, y, s, o) wooden chair facing the camera, standing on y; s = seat width. o: { col, back: true, b, cushion }
  K.chair = (ctx, x, y, s, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#AA6220', b), seatY = y - s * .75, lw = L2;
    if (o.back !== false) {
      for (const sx of [-1, 1]) { rrect(ctx, x + sx * s * .42 - 9 * U, seatY - s * 1.05, 18 * U, s * 1.05, 6 * U * (1 - b)); fillStroke(ctx, darken(col, .06), lw); }
      for (const k of [.2, .55]) { rrect(ctx, x - s * .42, seatY - s * (1.05 - k), s * .84, s * .14, 6 * U * (1 - b)); fillStroke(ctx, col, lw); }
    }
    for (const sx of [-1, 1]) { rrect(ctx, x + sx * s * .4 - 8 * U, seatY, 16 * U, s * .75, 4 * U * (1 - b)); fillStroke(ctx, darken(col, .1), lw); }
    pathPts(ctx, [[x - s / 2, seatY], [x + s / 2, seatY], [x + s * .42, seatY - s * .14], [x - s * .42, seatY - s * .14]]); fillStroke(ctx, lighten(col, .1), lw);
    panel(ctx, x - s / 2, seatY, s, 18 * U, col, { r: 4 * U * (1 - b), lw });
    if (o.cushion) { rrect(ctx, x - s * .4, seatY - s * .16, s * .8, s * .12, 10 * U); fillStroke(ctx, K.bcol(o.cushion, b), L3); if (o.back !== false) K.patch(ctx, x, seatY - s * .82, s * .1, 'heart', o.cushion, { b }); }
    return { seatY };
  };
  // screen(ctx, x, y, w, h, t, mode, o) screen content: 'off' | 'on' (block game cartoon) | 'game' | 'video' | fn(ctx, x, y, w, h, t)
  K.screen = (ctx, x, y, w, h, t, mode = 'off', o = {}) => {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if (typeof mode === 'function') mode(ctx, x, y, w, h, t);
    else if (mode === 'off' || !mode) {
      const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#1A2345'); g.addColorStop(1, '#161A28'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.moveTo(x + w * .1, y + h); ctx.lineTo(x + w * .45, y); ctx.lineTo(x + w * .62, y); ctx.lineTo(x + w * .27, y + h); ctx.fill();
    } else {
      // side-scrolling block game, our own
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#3D8FCF'); g.addColorStop(1, '#7BB0CF'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      const q = h / 8, sc = (t * q * 2.2) % (q * 6);
      ctx.fillStyle = '#FFFFFF'; for (let i = 0; i < 3; i++) { const cx = x + ((i * w * .45 - sc * .3) % (w * 1.3) + w * 1.3) % (w * 1.3) - w * .1; ellipse(ctx, cx, y + q * (1.2 + i * .5), q * .9, q * .35); ctx.fill(); }
      ctx.fillStyle = '#1CA92C'; ctx.fillRect(x, y + q * 6.4, w, q * 1.6); ctx.fillStyle = '#169627'; ctx.fillRect(x, y + q * 6.4, w, q * .3);
      const cols = ['#CF9335', '#CF2C1A', '#4C73CF', '#7B24CF'];
      for (let i = -1; i < 6; i++) { const bx = x + i * q * 3 - sc + q * 2, by = y + q * (3.8 + ((i + 9) % 3) * .7); ctx.fillStyle = cols[(i + 4) % 4]; ctx.fillRect(bx, by, q * 2, q * .7); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(bx, by, q * 2, q * .15); }
      for (let i = 0; i < 4; i++) { const cx = x + ((i * q * 3.5 - sc * 1.0) % (w + q) + w + q) % (w + q), cy = y + q * 3 + Math.sin(t * 4 + i) * q * .2; ctx.fillStyle = '#CFA90B'; circle(ctx, cx, cy, q * .3); ctx.fill(); }
      const jy = Math.abs(Math.sin(t * 3.2)) * q * 1.6, px = x + w * .35, py = y + q * 6.4 - jy;
      ctx.fillStyle = '#CF1C1C'; ctx.fillRect(px - q * .45, py - q * 1.4, q * .9, q * .9); ctx.fillStyle = '#F8DEC8'; ctx.fillRect(px - q * .38, py - q * 2.15, q * .76, q * .72); ctx.fillStyle = '#11227A'; ctx.fillRect(px - q * .4, py - q * .5, q * .8, q * .5);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + w * .04, y + h * .05, w * .3, q * .5); ctx.fillStyle = '#CFAF13'; ctx.fillRect(x + w * .05, y + h * .065, w * .28 * (.3 + .7 * pingpong(t * .3)), q * .3);
      ctx.fillStyle = 'rgba(255,255,255,.07)'; for (let yy = y; yy < y + h; yy += 6 * U) ctx.fillRect(x, yy, w, 2 * U);
    }
    ctx.restore();
  };
  // tv(ctx, x, y, w, h, t, o) flat TV whose bottom edge sits on y (centre x). o: { screen: 'off'|'on'|fn, b, glow } -> screen rect
  K.tv = (ctx, x, y, w, h, t, o = {}) => {
    const b = o.b || 0, bz = 14 * U, on = o.screen && o.screen !== 'off';
    if (on && o.glow !== false) K.glow(ctx, x, y - h / 2, w * 1.1, '#5096CF', .3);
    rrect(ctx, x - 40 * U, y - 4 * U, 80 * U, 14 * U, 4 * U); fillStroke(ctx, '#293252', L3);
    panel(ctx, x - w / 2, y - h, w, h, K.bcol('#1E253D', b), { r: 10 * U * (1 - b), lw: L2 });
    K.screen(ctx, x - w / 2 + bz, y - h + bz, w - 2 * bz, h - 2 * bz - 4 * U, t, o.screen || 'off');
    rrect(ctx, x - w / 2 + bz, y - h + bz, w - 2 * bz, h - 2 * bz - 4 * U, 3 * U); ctx.lineWidth = L3; ctx.strokeStyle = INK; ctx.stroke();
    circle(ctx, x + w / 2 - 20 * U, y - 9 * U, 3 * U); ctx.fillStyle = on ? '#4CCF71' : '#CF1B1B'; ctx.fill();
    if (b > .5) K.studs(ctx, x - w / 2, y - h, w, '#1E253D', (b - .5) * 2);
    return [x - w / 2 + bz, y - h + bz, w - 2 * bz, h - 2 * bz - 4 * U];
  };
  // monitor(ctx, x, y, w, h, t, o) desk monitor on a stand standing on y. o: { screen, b, glow } -> screen rect
  K.monitor = (ctx, x, y, w, h, t, o = {}) => {
    const b = o.b || 0, sh = 50 * U, on = o.screen && o.screen !== 'off';
    if (on && o.glow !== false) K.glow(ctx, x, y - sh - h / 2, w * 1.2, '#5096CF', .32);
    ellipse(ctx, x, y - 6 * U, w * .2, 9 * U); fillStroke(ctx, K.bcol('#313B61', b), L3);
    rrect(ctx, x - 10 * U, y - sh - 10 * U, 20 * U, sh + 4 * U, 3 * U); fillStroke(ctx, K.bcol('#313B61', b), L3);
    panel(ctx, x - w / 2, y - sh - h, w, h, K.bcol('#1E253D', b), { r: 10 * U * (1 - b), lw: L2 });
    const bz = 12 * U, sr = [x - w / 2 + bz, y - sh - h + bz, w - 2 * bz, h - 2 * bz];
    K.screen(ctx, sr[0], sr[1], sr[2], sr[3], t, o.screen || 'off');
    rrect(ctx, sr[0], sr[1], sr[2], sr[3], 3 * U); ctx.lineWidth = L3; ctx.strokeStyle = INK; ctx.stroke();
    return sr;
  };
  // books(ctx, x, y, w, seed, o) row of standing books on a shelf line y from x to x + w. o: { b, maxH }
  K.books = (ctx, x, y, w, seed = 1, o = {}) => {
    const b = o.b || 0, r = rng(seed * 3 + 1), mh = o.maxH || 90 * U, cols = ['#C03428', '#2C6CC0', '#C69934', '#5DAE6F', '#8048BB', '#C6718E', '#28A9A6'];
    let xx = x;
    while (xx < x + w - 18 * U) {
      const bw = (16 + r() * 14) * U, bh = mh * (.65 + r() * .35), c = K.bcol(cols[Math.floor(r() * cols.length)], b), lean = r() > .9 && xx > x + 30 * U;
      ctx.save(); ctx.translate(xx, y); if (lean) ctx.rotate(-.2);
      rrect(ctx, 0, -bh, bw, bh, 3 * U * (1 - b)); fillStroke(ctx, c, L3);
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(bw * .2, -bh * .78, bw * .6, 4 * U); ctx.fillRect(bw * .2, -bh * .3, bw * .6, 3 * U);
      ctx.restore(); xx += bw + (lean ? 8 * U : 1 * U);
    }
  };
  // shelf(ctx, x, y, w, seed, o) wall shelf plank at y with things on it. o: { items: ['books','plant','trophy','clock','toy','jar'], b, col }
  K.shelf = (ctx, x, y, w, seed = 1, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#AD621D', b), items = o.items || ['books', 'plant', 'trophy'], n = items.length, r = rng(seed);
    items.forEach((it, i) => {
      const sx = x + w * i / n + 10 * U, sw2 = w / n - 20 * U, cx = sx + sw2 / 2;
      if (it === 'books') K.books(ctx, sx, y, sw2, seed + i, { b, maxH: 80 * U });
      else if (it === 'plant') K.plant(ctx, cx, y, 70 * U, { kind: 'leafy', b, t: o.t, seed: seed + i });
      else if (it === 'trophy') { const tc = K.bcol('#C6940A', b); rrect(ctx, cx - 26 * U, y - 18 * U, 52 * U, 18 * U, 3 * U); fillStroke(ctx, K.bcol('#864319', b), L3); rrect(ctx, cx - 7 * U, y - 40 * U, 14 * U, 24 * U, 3 * U); fillStroke(ctx, tc, L3); ctx.beginPath(); if (b > .5) ctx.rect(cx - 26 * U, y - 90 * U, 52 * U, 52 * U); else { ctx.moveTo(cx - 30 * U, y - 92 * U); ctx.lineTo(cx + 30 * U, y - 92 * U); ctx.quadraticCurveTo(cx + 28 * U, y - 40 * U, cx, y - 38 * U); ctx.quadraticCurveTo(cx - 28 * U, y - 40 * U, cx - 30 * U, y - 92 * U); } fillStroke(ctx, tc, L3); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(cx - 18 * U, y - 84 * U, 8 * U, 26 * U); }
      else if (it === 'clock') { rrect(ctx, cx - 40 * U, y - 52 * U, 80 * U, 52 * U, 10 * U * (1 - b)); fillStroke(ctx, K.bcol('#F2F0EA', b), L3); K.clock(ctx, cx, y - 26 * U, 20 * U, o.hours ?? 7, { b, plain: true }); }
      else if (it === 'toy') { rrect(ctx, cx - 24 * U, y - 60 * U, 48 * U, 40 * U, 4 * U); fillStroke(ctx, K.bcol('#6D87AC', b), L3); rrect(ctx, cx - 18 * U, y - 92 * U, 36 * U, 30 * U, 6 * U); fillStroke(ctx, K.bcol('#8B9DB9', b), L3); circle(ctx, cx - 7 * U, y - 78 * U, 4 * U); ctx.fillStyle = '#149ECF'; ctx.fill(); circle(ctx, cx + 7 * U, y - 78 * U, 4 * U); ctx.fill(); seg(ctx, cx, y - 92 * U, cx, y - 104 * U, L3); circle(ctx, cx, y - 106 * U, 5 * U); fillStroke(ctx, '#CF2424', L3); rrect(ctx, cx - 20 * U, y - 20 * U, 14 * U, 20 * U, 2 * U); fillStroke(ctx, K.bcol('#6D87AC', b), L3); rrect(ctx, cx + 6 * U, y - 20 * U, 14 * U, 20 * U, 2 * U); fillStroke(ctx, K.bcol('#6D87AC', b), L3); }
      else if (it === 'jar') { rrect(ctx, cx - 30 * U, y - 70 * U, 60 * U, 70 * U, 14 * U * (1 - b)); fillStroke(ctx, 'rgba(220,240,250,.85)', L3); rrect(ctx, cx - 26 * U, y - 80 * U, 52 * U, 14 * U, 4 * U); fillStroke(ctx, K.bcol('#C03428', b), L3); for (let k = 0; k < 4; k++) { circle(ctx, cx + (r() - .5) * 30 * U, y - (14 + r() * 30) * U, 9 * U); fillStroke(ctx, '#AD621D', 1.6 * U); } }
      else if (it === 'globe') { seg(ctx, cx, y, cx, y - 30 * U, L2); circle(ctx, cx, y - 62 * U, 34 * U); fillStroke(ctx, K.bcol('#2C85C0', b), L3); K.blob(ctx, [[cx - 10 * U, y - 70 * U, 12 * U], [cx + 12 * U, y - 52 * U, 9 * U]], K.bcol('#46AE33', b), 1.4 * U); }
    });
    K.scallop(ctx, x - 4 * U, x + w + 4 * U, y + 18 * U, 11 * U, o.trim || '#FFF6E0', { b, local: true });
    K.cube(ctx, x - 8 * U, y + 18 * U, w + 16 * U, 18 * U, 12 * U, col, { b, lw: L2, vx: x + w / 2 });
    for (const bx of [x + 30 * U, x + w - 30 * U]) { ctx.beginPath(); ctx.moveTo(bx - 8 * U, y + 18 * U); ctx.lineTo(bx + 8 * U, y + 18 * U); ctx.lineTo(bx + 8 * U, y + 46 * U); ctx.closePath(); fillStroke(ctx, darken(col, .15), L3); }
  };
  // bookcase(ctx, x, y, w, h, seed, o) standing bookcase on y (left x). o: { b, col, rows }
  K.bookcase = (ctx, x, y, w, h, seed = 1, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#AA6220', b), rows = o.rows || 3, fw = 18 * U;
    K.shadow(ctx, x + w / 2, y, w * .6, 16 * U, .18);
    K.cube(ctx, x, y, w, h, 24 * U, col, { b, lw: L2 });
    ctx.fillStyle = darken(col, .25); ctx.fillRect(x + fw, y - h + fw, w - 2 * fw, h - 2 * fw);
    const rh = (h - 2 * fw) / rows;
    for (let i = 0; i < rows; i++) {
      const sy = y - fw - i * rh;
      if (i === rows - 1 && o.top !== false) { K.books(ctx, x + fw + 6 * U, sy - 4 * U, (w - 2 * fw) * .55, seed + i * 5, { b, maxH: rh * .8 }); K.plant(ctx, x + w * .78, sy - 4 * U, rh * .6, { kind: 'leafy', b, seed: seed + 9 }); }
      else K.books(ctx, x + fw + 6 * U, sy - 4 * U, w - 2 * fw - 12 * U, seed + i * 5, { b, maxH: rh * .8 });
      ctx.fillStyle = col; ctx.fillRect(x + fw - 2 * U, sy - 4 * U, w - 2 * fw + 4 * U, 12 * U); seg(ctx, x + fw, sy - 4 * U, x + w - fw, sy - 4 * U, L3);
    }
    rrect(ctx, x + fw, y - h + fw, w - 2 * fw, h - 2 * fw, 2 * U); ctx.lineWidth = L3; ctx.strokeStyle = INK; ctx.stroke();
  };
  // plant(ctx, x, y, s, o) potted plant standing on (x, y); s = height. o: { kind: 'monstera'|'leafy'|'snake'|'round'|'fern', pot, b, t, seed }
  K.plant = (ctx, x, y, s, o = {}) => {
    const b = o.b || 0, kind = o.kind || 'leafy', pc = K.bcol(o.pot || '#F2F0EA', b), lc = K.bcol(o.col || '#2AA334', b), t = o.t || 0, r = rng((o.seed || 1) * 9 + 2);
    const pw = s * .42, ph = s * .3;
    K.shadow(ctx, x, y, pw * .7, pw * .14, .16);
    const sway = Math.sin(t * 1.4 + x * .01) * .04;
    const leaf = (ang, len, wid, c) => {
      ctx.save(); ctx.translate(x, y - ph); ctx.rotate(ang + sway);
      ctx.beginPath();
      if (b > .5) ctx.rect(-wid / 2, -len, wid, len * .9);
      else if (kind === 'snake') { ctx.moveTo(-wid / 2, 0); ctx.quadraticCurveTo(-wid * .7, -len * .6, 0, -len); ctx.quadraticCurveTo(wid * .7, -len * .6, wid / 2, 0); ctx.closePath(); }
      else { ctx.moveTo(0, 0); ctx.quadraticCurveTo(-wid, -len * .45, 0, -len); ctx.quadraticCurveTo(wid, -len * .45, 0, 0); }
      fillStroke(ctx, c, L3);
      if (b <= .5) { ctx.beginPath(); ctx.moveTo(0, -len * .08); ctx.quadraticCurveTo(kind === 'snake' ? 0 : wid * .08, -len * .5, 0, -len * .9); ctx.lineWidth = 1.8 * U; ctx.strokeStyle = rgba(darken(c, .4), .5); ctx.stroke(); }
      ctx.restore();
    };
    if (kind === 'round') {
      const cy = y - ph - s * .32; if (b > .5) { panel(ctx, x - s * .34, cy - s * .32, s * .68, s * .62, lc, { r: 3 * U, lw: L2 }); } else K.blob(ctx, [[x, cy, s * .32], [x - s * .2, cy + s * .1, s * .2], [x + s * .2, cy + s * .1, s * .2]], lc, L2);
    } else {
      const n = kind === 'snake' ? 5 : kind === 'monstera' ? 6 : 7;
      for (let i = 0; i < n; i++) {
        const k = n === 1 ? 0 : i / (n - 1) - .5, ang = k * (kind === 'snake' ? .5 : 1.7) + (r() - .5) * .15;
        const len = s * (kind === 'snake' ? (.6 + r() * .4) : kind === 'monstera' ? .55 + r() * .15 : .45 + r() * .2) * (1 - Math.abs(k) * .25);
        leaf(ang, len, s * (kind === 'monstera' ? .34 : kind === 'snake' ? .1 : .16), i % 2 ? lighten(lc, .08) : lc);
      }
    }
    ctx.beginPath(); if (b > .5) ctx.rect(x - pw / 2, y - ph, pw, ph); else { ctx.moveTo(x - pw / 2, y - ph); ctx.lineTo(x + pw / 2, y - ph); ctx.lineTo(x + pw * .38, y); ctx.lineTo(x - pw * .38, y); ctx.closePath(); }
    const g = ctx.createLinearGradient(0, y - ph, 0, y); g.addColorStop(0, lighten(pc, .05)); g.addColorStop(1, darken(pc, .1)); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = L2; ctx.strokeStyle = INK; ctx.stroke();
    rrect(ctx, x - pw * .56, y - ph - 6 * U, pw * 1.12, 16 * U, 5 * U * (1 - b)); fillStroke(ctx, lighten(pc, .04), L3);
    if (b > .5) K.studs(ctx, x - pw * .56, y - ph - 6 * U, pw * 1.12, pc, 1);
  };
  // clock(ctx, x, y, r, hours, o) round button-style wall clock with a stitched rim showing `hours` (float, 0..24). o: { rim, b, plain, star }
  K.clock = (ctx, x, y, r, hours = 3, o = {}) => {
    const b = o.b || 0, rim = K.bcol(o.rim || '#314C92', b);
    if (!o.plain) { ctx.fillStyle = rgba(INK, .12); circle(ctx, x + 5 * U, y + 7 * U, r * 1.08); ctx.fill(); }
    if (b > .5) rrect(ctx, x - r * 1.08, y - r * 1.08, r * 2.16, r * 2.16, 4 * U); else circle(ctx, x, y, r * 1.08);
    fillStroke(ctx, rim, L2);
    if (b > .5) rrect(ctx, x - r * .9, y - r * .9, r * 1.8, r * 1.8, 3 * U); else circle(ctx, x, y, r * .9);
    fillStroke(ctx, '#FFFDF6', L3);
    if (b <= .5 && !o.plain) { circle(ctx, x, y, r * 1.0); K.stitch(ctx, K.THREAD, Math.max(1.6 * U, r * .045), .6); }
    if (r > 25 * U) {
      // hour marks are dots; the gold Patch star (o.star) sits at 12
      ctx.beginPath(); for (let i = 0; i < 12; i++) { if (i === 9 && o.star) continue; const a = i / 12 * TAU, rr = i % 3 ? r * .045 : r * .085, px = x + Math.cos(a) * r * .74, py = y + Math.sin(a) * r * .74; ctx.moveTo(px + rr, py); ctx.arc(px, py, rr, 0, TAU); }
      ctx.fillStyle = rgba(INK, .75); ctx.fill();
      if (o.star) K.patchStar(ctx, x, y - r * .7, r * .2, { b, lw: L3 });
    }
    const hh = ((hours % 12) + 12) % 12, ha = hh / 12 * TAU - Math.PI / 2, ma = (hh % 1) * TAU - Math.PI / 2;
    seg(ctx, x, y, x + Math.cos(ha) * r * .45, y + Math.sin(ha) * r * .45, Math.max(2 * U, r * .09));
    seg(ctx, x, y, x + Math.cos(ma) * r * .68, y + Math.sin(ma) * r * .68, Math.max(1.6 * U, r * .06));
    circle(ctx, x, y, Math.max(2 * U, r * .07)); ctx.fillStyle = '#C02014'; ctx.fill();
  };
  // digital(ctx, x, y, w, h, str, o) bedside digital clock (bottom-centre x, y). o: { b, col }
  K.digital = (ctx, x, y, w, h, str, o = {}) => {
    const b = o.b || 0;
    panel(ctx, x - w / 2, y - h, w, h, K.bcol(o.col || '#293055', b), { r: 10 * U * (1 - b), lw: L2 });
    rrect(ctx, x - w / 2 + 8 * U, y - h + 8 * U, w - 16 * U, h - 16 * U, 4 * U); ctx.fillStyle = '#1D1F2B'; ctx.fill();
    K.glow(ctx, x, y - h / 2, w * .6, '#CF1A1A', .25);
    text(ctx, str, x, y - h / 2 + 1 * U, h * .5, '#CF2424', INK, 0, FONT, 800);
  };

  // ---------------------------------------------------------------- damage
  const _b_crackMemo = new Map();
  function _b_crack(seed, len) {
    const key = seed + ':' + Math.round(len); let c = _b_crackMemo.get(key); if (c) return c;
    const r = rng(seed * 17 + 5), main = [[0, 0]]; let a = r() * TAU, x = 0, y = 0, L = 0;
    const branches = [];
    while (L < len) { const s = (22 + r() * 30) * U; a += (r() - .5) * 1.1; x += Math.cos(a) * s; y += Math.sin(a) * s; L += s; main.push([x, y, L]); if (r() < .3 && main.length > 2) branches.push({ at: L, pts: _b_branch(r, x, y, a + (r() > .5 ? 1 : -1) * (.7 + r() * .6), len * .35) }); }
    c = { main, branches, len: L }; _b_crackMemo.set(key, c); return c;
  }
  function _b_branch(r, x, y, a, len) { const pts = [[x, y, 0]]; let L = 0; while (L < len) { const s = (16 + r() * 20) * U; a += (r() - .5) * .9; x += Math.cos(a) * s; y += Math.sin(a) * s; L += s; pts.push([x, y, L]); } return pts; }
  function _b_strokeTo(ctx, pts, upto) {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i], q = pts[i - 1];
      if (p[2] <= upto) ctx.lineTo(p[0], p[1]);
      else { const k = (upto - q[2]) / Math.max(1e-6, p[2] - q[2]); if (k > 0) ctx.lineTo(lerp(q[0], p[0], k), lerp(q[1], p[1], k)); break; }
    }
  }
  // crack(ctx, x, y, len, f, seed, o) a spreading crack from (x, y); f 0..1 of its length is visible. o: { col (surface), lw, sy (squash) }
  K.crack = (ctx, x, y, len, f, seed, o = {}) => {
    if (f <= 0) return;
    const c = _b_crack(seed, len), upto = c.len * clamp(f), lw = o.lw ?? 4 * U;
    ctx.save(); ctx.translate(x, y); if (o.sy) ctx.scale(1, o.sy);
    ctx.beginPath(); _b_strokeTo(ctx, c.main, upto);
    for (const br of c.branches) if (br.at < upto) { const bp = br.pts.map(p => [p[0], p[1], p[2]]); _b_strokeTo(ctx, bp, (upto - br.at) * .8); }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.lineWidth = lw * 1.9; ctx.strokeStyle = rgba(lighten(o.col || '#FFFFFF', .5), .7); ctx.stroke();
    ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
    // chip at the origin
    ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + seed, rr2 = (i % 2 ? 8 : 18) * U * clamp(f * 3); ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } ctx.closePath(); ctx.fillStyle = rgba(INK, .75); ctx.fill();
    ctx.restore();
  };
  // damageWall(ctx, R, area, o) cracks + holes on a wall in the current transform.
  //   area: { x0, x1, y0, y1 } where cracks may start. Returns the falling-piece list for damagePieces().
  K.damageWall = (ctx, R, area, o = {}) => {
    const d = R.dmg; if (d <= 0) return [];
    const r = rng((R.seed || 1) * 31 + 7), n = o.n || 7, pieces = [];
    for (let i = 0; i < n; i++) {
      const x = lerp(area.x0, area.x1, (i + .2 + r() * .6) / n), y = lerp(area.y0, area.y1, .15 + r() * .7), th = i / n * .45;
      const f = clamp((d - th) / .4);
      K.crack(ctx, x, y, (220 + r() * 200) * U, f, i * 13 + (R.seed || 1), { col: o.col });
      // pieces: chunks that fall from this crack
      const pth = .55 + r() * .4, sz = (40 + r() * 46) * U;
      if (d > pth) {
        // hole
        ctx.save(); ctx.translate(x, y + 10 * U);
        ctx.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, rr2 = sz * (.55 + .3 * hash1(i * 9 + k)); ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2 * .8); } ctx.closePath();
        ctx.fillStyle = '#7A443B'; ctx.fill(); ctx.save(); ctx.clip();
        ctx.fillStyle = '#A34427'; for (let yy = -sz; yy < sz; yy += 18 * U) for (let xx = -sz + ((yy / (18 * U)) & 1) * 20 * U; xx < sz; xx += 40 * U) ctx.fillRect(xx + 2 * U, yy + 2 * U, 36 * U, 14 * U);
        ctx.restore(); ctx.lineWidth = L3; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
      }
      pieces.push({ x, y: y + 10 * U, sz, th: pth, seed: i * 7 + 3, col: o.col || '#CCB287' });
    }
    // dust trickle
    if (d > .25) {
      ctx.fillStyle = rgba(o.dust || '#C0AE8F', .8);
      for (let i = 0; i < 18; i++) { const px = lerp(area.x0, area.x1, hash1(i * 3.3)), ph = ((R.t * (.5 + hash1(i) * .6) + hash1(i * 7.1)) % 1); circle(ctx, px + Math.sin(ph * 6 + i) * 6 * U, area.y0 + ph * ph * (area.y1 - area.y0 + 400 * U), (2 + 3 * hash1(i * 5)) * U * (1 - ph * .5)); ctx.fill(); }
    }
    return pieces;
  };
  // damagePieces(ctx, R, pieces, floorY) chunks falling from the wall onto the floor (deterministic from t and
  //   o.damageT0 if given, otherwise from the damage amount)
  K.damagePieces = (ctx, R, pieces, floorY) => {
    const d = R.dmg, t0 = R.o.damageT0;
    for (const P of pieces) {
      if (d <= P.th) continue;
      const tt = t0 != null ? Math.max(0, R.t - t0 - (P.th - .5) * 1.4) : inv(P.th, P.th + .12, d) * .7;
      const land = floorY + (hash1(P.seed) - .3) * 90 * U, g = 2600 * U, fallT = Math.sqrt(2 * Math.max(1, land - P.y) / g);
      let y, rot;
      if (tt < fallT) { y = P.y + .5 * g * tt * tt; rot = tt * (3 + hash1(P.seed * 3) * 4); }
      else { const bt = tt - fallT, bh = Math.max(0, Math.sin(Math.min(bt / .18, 1) * Math.PI)) * 30 * U * Math.exp(-bt * 4); y = land - bh; rot = fallT * (3 + hash1(P.seed * 3) * 4) + (hash1(P.seed) - .5) * .3; }
      const x = P.x + (hash1(P.seed * 5) - .5) * 80 * U * Math.min(1, tt / Math.max(.01, fallT));
      if (tt >= fallT) K.shadow(ctx, x, land + 6 * U, P.sz * .6, 8 * U, .2);
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, rr2 = P.sz * (.45 + .25 * hash1(P.seed * 9 + k)); ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2 * .75); } ctx.closePath();
      fillStroke(ctx, P.col, L2); ctx.fillStyle = rgba(INK, .12); ctx.fill();
      ctx.restore();
      if (tt >= fallT && tt < fallT + .5) { const k = (tt - fallT) / .5; ctx.fillStyle = `rgba(240,230,215,${(1 - k) * .7})`; for (let j = 0; j < 5; j++) { circle(ctx, x + (j - 2) * 22 * U * (1 + k), land - 10 * U - k * 30 * U * hash1(j + P.seed), (14 + 10 * k) * U); ctx.fill(); } }
    }
  };
  // tiltOf(R, i) -> picture-frame tilt (radians) for frame i under damage
  K.tiltOf = (R, i = 0) => {
    const d = R.dmg; if (d <= 0) return 0;
    const dir = i % 2 ? -1 : 1, base = ease(inv(.2, .55, d)) * (i === 0 ? .22 : .08) * dir;
    const wob = R.o.damageT0 != null ? jiggle(R.t, R.o.damageT0 + .1 + i * .05, 3, .2) * .08 : 0;
    return base + wob;
  };
  // damageFloor(ctx, F, R, o) cracks across a floor plane (screen space)
  K.damageFloor = (ctx, F, R, o = {}) => {
    const d = R.dmg; if (d <= .15) return;
    const r = rng((R.seed || 1) * 5 + 3);
    for (let i = 0; i < (o.n || 3); i++) {
      const u = CX + (r() - .5) * W * 1.1, v = .4 + r() * .9, s = F(u, v);
      SCREEN(ctx); ctx.save(); ctx.translate(s[0], s[1]); ctx.scale(s[2], s[2] * .45); ctx.rotate(F.cam.r || 0);
      K.crack(ctx, 0, 0, (260 + r() * 200) * U, clamp((d - .15 - i * .1) / .5), 99 + i, { col: o.col, lw: 5 * U });
      ctx.restore();
    }
  };

  // ---------------------------------------------------------------- mess
  const _b_MESS = {
    toys: ['block', 'ball', 'car', 'teddy', 'crayon', 'sock', 'book', 'paper', 'block', 'ball'],
    papers: ['paper', 'paper', 'ball2', 'book', 'crayon', 'paper', 'pencil'],
    kitchen: ['plate', 'cup', 'crumbs', 'paper', 'spill', 'banana', 'cup'],
    yard: ['leaf', 'leaf', 'ball', 'leaf', 'can', 'paper', 'stick'],
    street: ['leaf', 'can', 'paper', 'leaf', 'bottle', 'paper'],
  };
  function _b_item(ctx, kind, r, b) {
    const C = ['#C03428', '#2C6CC0', '#C69934', '#5DAE6F', '#8048BB', '#C6718E'], c = K.bcol(C[Math.floor(r() * C.length)], b), lw = L3;
    switch (kind) {
      case 'block': { const s = 38 * U; K.cube(ctx, -s / 2, 0, s, s, s * .35, c, { lw, b, studs: true }); text(ctx, 'ABCX'[Math.floor(r() * 4)], 0, -s / 2, s * .6, '#FFFFFF', INK, 3 * U, TITLE, 400); break; }
      case 'ball': { const s = 30 * U; K.shadow(ctx, 0, 0, s, s * .3, .2); circle(ctx, 0, -s, s); fillStroke(ctx, c, lw); ctx.save(); circle(ctx, 0, -s, s); ctx.clip(); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-s, -s * 1.25, s * 2, s * .5); ctx.restore(); circle(ctx, 0, -s, s); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); break; }
      case 'car': { rrect(ctx, -34 * U, -30 * U, 68 * U, 22 * U, 8 * U); fillStroke(ctx, c, lw); rrect(ctx, -18 * U, -44 * U, 34 * U, 16 * U, 6 * U); fillStroke(ctx, '#8EB6CA', lw); for (const wx of [-20, 20]) { circle(ctx, wx * U, -8 * U, 9 * U); fillStroke(ctx, '#293252', lw); } break; }
      case 'teddy': { K.shadow(ctx, 0, 0, 34 * U, 9 * U, .2); const tc = K.bcol('#AD621D', b); K.blob(ctx, [[0, -30 * U, 28 * U], [-22 * U, -6 * U, 11 * U], [22 * U, -6 * U, 11 * U]], tc, lw); K.blob(ctx, [[0, -72 * U, 22 * U], [-18 * U, -90 * U, 9 * U], [18 * U, -90 * U, 9 * U]], tc, lw); ellipse(ctx, 0, -66 * U, 10 * U, 7 * U); ctx.fillStyle = '#C69969'; ctx.fill(); ctx.fillStyle = INK; circle(ctx, -8 * U, -76 * U, 3 * U); ctx.fill(); circle(ctx, 8 * U, -76 * U, 3 * U); ctx.fill(); break; }
      case 'crayon': case 'pencil': { ctx.save(); ctx.rotate((r() - .5) * 2); rrect(ctx, -30 * U, -8 * U, 52 * U, 12 * U, 3 * U); fillStroke(ctx, kind === 'pencil' ? '#C8A22F' : c, lw); ctx.beginPath(); ctx.moveTo(22 * U, -8 * U); ctx.lineTo(34 * U, -2 * U); ctx.lineTo(22 * U, 4 * U); ctx.closePath(); fillStroke(ctx, kind === 'pencil' ? '#C6A067' : c, lw); ctx.restore(); break; }
      case 'sock': { ctx.save(); ctx.rotate((r() - .5) * 1.5); ctx.scale(1, .6); ctx.beginPath(); ctx.moveTo(-10 * U, -40 * U); ctx.lineTo(12 * U, -40 * U); ctx.lineTo(12 * U, -6 * U); ctx.quadraticCurveTo(12 * U, 8 * U, -2 * U, 8 * U); ctx.lineTo(-34 * U, 8 * U); ctx.quadraticCurveTo(-44 * U, -6 * U, -28 * U, -10 * U); ctx.lineTo(-10 * U, -10 * U); ctx.closePath(); fillStroke(ctx, c, lw); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-10 * U, -40 * U, 22 * U, 9 * U); ctx.restore(); break; }
      case 'book': { ctx.save(); ctx.scale(1, .55); ctx.rotate((r() - .5) * 1.2); rrect(ctx, -40 * U, -28 * U, 80 * U, 56 * U, 4 * U); fillStroke(ctx, c, lw); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-26 * U, -14 * U, 40 * U, 6 * U); ctx.restore(); break; }
      case 'paper': { ctx.save(); ctx.scale(1, .55); ctx.rotate((r() - .5) * 2); rrect(ctx, -32 * U, -42 * U, 64 * U, 84 * U, 2 * U); fillStroke(ctx, '#FFFFFF', lw); ctx.beginPath(); for (let k = 0; k < 5; k++) { ctx.moveTo(-22 * U, (-28 + k * 13) * U); ctx.lineTo(22 * U, (-28 + k * 13) * U); } ctx.lineWidth = 2 * U; ctx.strokeStyle = '#568CC2'; ctx.stroke(); ctx.restore(); break; }
      case 'ball2': { K.blob(ctx, [[0, -16 * U, 16 * U], [8 * U, -22 * U, 10 * U], [-8 * U, -12 * U, 10 * U]], '#FAFAF5', lw); break; }
      case 'plate': { ellipse(ctx, 0, -6 * U, 42 * U, 14 * U); fillStroke(ctx, '#FFFFFF', lw); ellipse(ctx, 0, -6 * U, 26 * U, 8 * U); ctx.lineWidth = 2 * U; ctx.strokeStyle = '#8FA7C2'; ctx.stroke(); circle(ctx, 6 * U, -8 * U, 5 * U); ctx.fillStyle = '#AD621D'; ctx.fill(); break; }
      case 'cup': { ctx.save(); ctx.rotate(1.4); rrect(ctx, -16 * U, -40 * U, 32 * U, 40 * U, 6 * U); fillStroke(ctx, c, lw); ctx.restore(); ellipse(ctx, 26 * U, 0, 26 * U, 7 * U); ctx.fillStyle = 'rgba(140,90,60,.5)'; ctx.fill(); break; }
      case 'crumbs': { ctx.fillStyle = '#AD621D'; for (let k = 0; k < 7; k++) { circle(ctx, (r() - .5) * 60 * U, -(r() * 10) * U, (3 + r() * 4) * U); ctx.fill(); } break; }
      case 'spill': { ctx.save(); ctx.scale(1, .4); K.blob(ctx, [[0, 0, 34 * U], [26 * U, 10 * U, 20 * U], [-24 * U, 8 * U, 18 * U]], 'rgba(255,255,255,.85)', 2 * U, rgba(INK, .5)); ctx.restore(); break; }
      case 'banana': { ctx.beginPath(); ctx.arc(0, -40 * U, 36 * U, .5, 2.6); ctx.arc(0, -46 * U, 30 * U, 2.5, .6, true); ctx.closePath(); fillStroke(ctx, '#C8A711', lw); break; }
      case 'leaf': { ctx.save(); ctx.scale(1, .6); ctx.rotate(r() * TAU); ctx.beginPath(); ctx.moveTo(-24 * U, 0); ctx.quadraticCurveTo(0, -20 * U, 24 * U, 0); ctx.quadraticCurveTo(0, 20 * U, -24 * U, 0); fillStroke(ctx, K.bcol(['#C07214', '#B7390F', '#C69934', '#75AA32'][Math.floor(r() * 4)], b), lw); seg(ctx, -20 * U, 0, 20 * U, 0, 1.6 * U, rgba(INK, .5)); ctx.restore(); break; }
      case 'can': { ctx.save(); ctx.rotate(1.5); rrect(ctx, -14 * U, -40 * U, 28 * U, 40 * U, 5 * U); fillStroke(ctx, c, lw); ctx.fillStyle = '#D9DEE8'; ctx.fillRect(-14 * U, -40 * U, 28 * U, 7 * U); ctx.restore(); break; }
      case 'bottle': { ctx.save(); ctx.rotate(1.5); rrect(ctx, -12 * U, -50 * U, 24 * U, 50 * U, 8 * U); fillStroke(ctx, 'rgba(150,210,230,.9)', lw); ctx.restore(); break; }
      case 'stick': { seg(ctx, -40 * U, -4 * U, 40 * U, 2 * U, 9 * U, INK); seg(ctx, -40 * U, -4 * U, 40 * U, 2 * U, 5 * U, '#904819'); break; }
    }
  }
  // mess(ctx, F, R, o) scattered items on a floor plane, count grows with R.mess (seeded, pops in).
  //   o: { kind: 'toys'|'papers'|'kitchen'|'yard'|'street', u0, u1, v0, v1, n, avoid: [[u, halfWidth], ...] }
  K.mess = (ctx, F, R, o = {}) => {
    const m = R.mess; if (m <= 0) return;
    const kinds = _b_MESS[o.kind || 'toys'] || _b_MESS.toys, N = o.n || 26, r = rng((R.seed || 1) * 41 + 3);
    const u0 = o.u0 ?? CX - W * .9, u1 = o.u1 ?? CX + W * .9, v0 = o.v0 ?? .3, v1 = o.v1 ?? Math.min(F.vmax, 1.8);
    const list = [];
    for (let i = 0; i < N; i++) {
      const u = lerp(u0, u1, r()), v = lerp(v0, v1, r()), kind = kinds[Math.floor(r() * kinds.length)], seed = r() * 1000, th = i / N;
      if (m <= th) continue;
      if (o.avoid && o.avoid.some(([au, aw]) => Math.abs(u - au) < aw)) continue;
      list.push({ u, v, kind, seed, s: backOut(clamp((m - th) * N * .5), 2.5) });
    }
    list.sort((a, b2) => a.v - b2.v);
    for (const it of list) {
      ctx.save(); K.onF(ctx, F, it.u, it.v); ctx.scale(it.s, it.s);
      _b_item(ctx, it.kind, rng(it.seed), R.bp(F.x(it.u, it.v), F.y(it.v)));
      ctx.restore();
    }
  };
  K.item = (ctx, kind, seed = 1, b = 0) => _b_item(ctx, kind, rng(seed), b);

  // ---------------------------------------------------------------- kitchen
  // fridge(ctx, x, y, w, h, t, o) fridge standing on y (centre x); o.open 0..1 swings the main door toward the camera
  //   showing lit shelves of food. o: { col, b, open, magnets }
  K.fridge = (ctx, x, y, w, h, t, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#EEF3F6', b), open = clamp(o.open || 0), x0 = x - w / 2, yT = y - h, fz = h * .32, r = 18 * U * (1 - b);
    K.shadow(ctx, x, y, w * .6, 16 * U, .2);
    if (b > .5) K.studs(ctx, x0, yT, w, col, (b - .5) * 2);
    panel(ctx, x0, yT, w, h, col, { r, lw: L2 });
    // freezer door
    panel(ctx, x0 + 8 * U, yT + 8 * U, w - 16 * U, fz - 12 * U, lighten(col, .03), { r: r * .7, lw: L3 });
    rrect(ctx, x0 + w - 36 * U, yT + fz - 80 * U, 14 * U, 60 * U, 6 * U); fillStroke(ctx, K.bcol('#8D9DB1', b), L3);
    const my = yT + fz + 4 * U, mh = h - fz - 22 * U, mx = x0 + 8 * U, mw = w - 16 * U;
    // interior (visible as the door opens)
    if (open > .01) {
      ctx.save(); rrect(ctx, mx, my, mw, mh, 8 * U); ctx.clip();
      ctx.fillStyle = '#F6FBFF'; ctx.fillRect(mx, my, mw, mh);
      const g = ctx.createRadialGradient(x, my + 20 * U, 10 * U, x, my + mh * .4, mw); g.addColorStop(0, 'rgba(255,255,240,.9)'); g.addColorStop(1, 'rgba(200,225,240,.6)'); ctx.fillStyle = g; ctx.fillRect(mx, my, mw, mh);
      const rows = 3, rh = mh / rows;
      for (let i = 1; i <= rows; i++) { const sy = my + rh * i - 10 * U; ctx.fillStyle = 'rgba(190,220,235,.9)'; ctx.fillRect(mx, sy, mw, 8 * U); seg(ctx, mx, sy, mx + mw, sy, L3, rgba(INK, .5)); }
      // food
      const fy = i => my + rh * (i + 1) - 10 * U;
      rrect(ctx, mx + mw * .1, fy(0) - 90 * U, 46 * U, 90 * U, 4 * U); fillStroke(ctx, '#FFFFFF', L3); ctx.fillStyle = '#2C6CC0'; ctx.fillRect(mx + mw * .1, fy(0) - 50 * U, 46 * U, 22 * U);
      rrect(ctx, mx + mw * .45, fy(0) - 70 * U, 40 * U, 70 * U, 10 * U); fillStroke(ctx, '#C8760B', L3);
      for (let k = 0; k < 3; k++) { ellipse(ctx, mx + mw * .72 + k * 22 * U, fy(1) - 16 * U, 11 * U, 15 * U); fillStroke(ctx, '#FFF4E0', L3); }
      rrect(ctx, mx + mw * .12, fy(1) - 60 * U, 90 * U, 60 * U, 8 * U); fillStroke(ctx, '#CA768D', L3); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(mx + mw * .12, fy(1) - 48 * U, 90 * U, 10 * U);
      circle(ctx, mx + mw * .3, fy(2) - 22 * U, 22 * U); fillStroke(ctx, '#C02014', L3); K.blob(ctx, [[mx + mw * .62, fy(2) - 24 * U, 22 * U], [mx + mw * .72, fy(2) - 30 * U, 18 * U]], '#46AE33', L3);
      ctx.restore();
      K.glow(ctx, x, my + mh * .3, w * 1.3, '#E8F6FF', .35 * open);
    }
    // main door leaf (hinge on the left)
    const a = open * 1.95, cw = Math.cos(a), sw = Math.sin(a), hx = x0 + 6 * U, fx = hx + (mw + 4 * U) * cw, dh = mh * .08 * sw;
    const HT = [hx, my], HB = [hx, my + mh], FT = [fx, my - dh * .5], FB = [fx, my + mh + dh * .5];
    if (open < .02) { panel(ctx, mx, my, mw, mh, lighten(col, .03), { r: r * .7, lw: L3 }); rrect(ctx, x0 + w - 36 * U, my + 30 * U, 14 * U, 110 * U, 6 * U); fillStroke(ctx, K.bcol('#8D9DB1', b), L3); }
    else {
      const th = 26 * U * sw;
      if (cw >= 0) { pathPts(ctx, [HT, FT, FB, HB]); fillStroke(ctx, mixc(col, '#99A7BA', sw * .4), L3); pathPts(ctx, [FT, [FT[0] - th * .7, FT[1] + 4 * U], [FB[0] - th * .7, FB[1] - 4 * U], FB]); fillStroke(ctx, darken(col, .12), L3); }
      else {
        // inside face of the door with shelves of bottles
        pathPts(ctx, [HT, FT, FB, HB]); fillStroke(ctx, '#F1F6F9', L3);
        const P = (s, q) => [lerp(lerp(HT[0], FT[0], s), lerp(HB[0], FB[0], s), q), lerp(lerp(HT[1], FT[1], s), lerp(HB[1], FB[1], s), q)];
        for (const q of [.3, .62, .9]) { const A = P(.08, q), B2 = P(.92, q); seg(ctx, A[0], A[1], B2[0], B2[1], 8 * U, INK); seg(ctx, A[0], A[1], B2[0], B2[1], 5 * U, '#CFE3EE'); for (let k = 0; k < 3; k++) { const C2 = P(.2 + k * .3, q); rrect(ctx, C2[0] - 8 * U, C2[1] - 50 * U, 16 * U, 48 * U, 5 * U); fillStroke(ctx, ['#5DAE6F', '#C69934', '#C03428'][k], L3); } }
      }
    }
    if (o.magnets !== false && open < .3) { const mc = ['#C02916', '#C69934', '#2076C0', '#46AE33']; for (let i = 0; i < 4; i++) { circle(ctx, x0 + w * (.2 + i * .14), my + 60 * U + (i % 2) * 30 * U, 10 * U); fillStroke(ctx, mc[i], L3); } rrect(ctx, x0 + w * .22, my + 110 * U, 110 * U, 80 * U, 3 * U); fillStroke(ctx, '#FFFFFF', L3); ctx.fillStyle = '#C6718E'; circle(ctx, x0 + w * .22 + 55 * U, my + 150 * U, 18 * U); ctx.fill(); }
    rrect(ctx, x0 + 10 * U, y - 16 * U, w - 20 * U, 12 * U, 4 * U); ctx.fillStyle = rgba(INK, .25); ctx.fill();
  };
  // counter(ctx, x0, x1, y, h, o) base cabinets (stitched doors, button knobs) with a countertop standing on y. o: { col, top, knob, b, door: 130 U } -> top y
  K.counter = (ctx, x0, x1, y, h, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#496BC0', b), top = K.bcol(o.top || '#F6EFE2', b), w = x1 - x0, th = 26 * U, d = o.d ?? 40 * U;
    K.shadow(ctx, (x0 + x1) / 2, y, w * .55, 16 * U, .15);
    ctx.fillStyle = darken(col, .35); ctx.fillRect(x0 + 10 * U, y - 22 * U, w - 20 * U, 22 * U);
    panel(ctx, x0 + 4 * U, y - h, w - 8 * U, h - 18 * U, col, { r: 4 * U * (1 - b), lw: L2 });
    const dw = o.door || 130 * U, n = Math.max(1, Math.round((w - 8 * U) / dw)), ddw = (w - 8 * U) / n;
    for (let i = 0; i < n; i++) {
      const dx = x0 + 4 * U + i * ddw;
      panel(ctx, dx + 8 * U, y - h + 14 * U, ddw - 16 * U, 46 * U, lighten(col, .04), { r: 5 * U * (1 - b), lw: L3 });
      panel(ctx, dx + 8 * U, y - h + 70 * U, ddw - 16 * U, h - 108 * U, lighten(col, .04), { r: 5 * U * (1 - b), lw: L3 });
      if (b <= .5) K.stitchRect(ctx, dx + 8 * U, y - h + 70 * U, ddw - 16 * U, h - 108 * U, 5 * U, K.THREAD, { in: 7 * U, dash: .6, lw: 2 * U });
      K.button(ctx, dx + ddw / 2, y - h + 37 * U, 9 * U, o.knob || '#FFF6E0', { b, lw: 1.8 * U });
      K.button(ctx, dx + (i % 2 ? 28 * U : ddw - 28 * U), y - h + 100 * U, 11 * U, o.knob || '#FFF6E0', { b, lw: 1.8 * U });
    }
    pathPts(ctx, [[x0 - 8 * U, y - h], [x1 + 8 * U, y - h], [x1 + 8 * U - d * .2, y - h - d], [x0 - 8 * U + d * .2, y - h - d]]); fillStroke(ctx, lighten(top, .04), L2);
    panel(ctx, x0 - 10 * U, y - h - 4 * U, w + 20 * U, th, top, { r: 6 * U * (1 - b), lw: L2 });
    if (b > .5) K.studsTop(ctx, x0 + 10 * U, x1 - 10 * U, y - h - d * .5, top, (b - .5) * 2, 5 * U);
    return y - h - d * .55;
  };
  // cabinets(ctx, x0, x1, y, h, o) wall cabinets (top y) with glass doors and dishes. o: { col, glass, b, seed }
  K.cabinets = (ctx, x0, x1, y, h, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#FBFAF6', b), w = x1 - x0, n = Math.max(1, Math.round(w / (150 * U))), dw = w / n, r = rng(o.seed || 4);
    ctx.fillStyle = rgba(INK, .1); ctx.fillRect(x0 + 8 * U, y + 10 * U, w, h);
    panel(ctx, x0, y, w, h, col, { r: 6 * U * (1 - b), lw: L2 });
    if (b <= .5) K.scallop(ctx, x0, x0 + w, y + h, 12 * U, col, { local: true, lw: L3 });
    const dc = ['#C03428', '#2C6CC0', '#C69934', '#5DAE6F', '#C6718E'];
    for (let i = 0; i < n; i++) {
      const dx = x0 + i * dw + 10 * U, gw = dw - 20 * U, gy = y + 12 * U, gh = h - 24 * U;
      panel(ctx, dx, gy, gw, gh, '#DCEEF5', { r: 5 * U * (1 - b), lw: L3, flat: true });
      ctx.save(); rrect(ctx, dx, gy, gw, gh, 5 * U); ctx.clip();
      const shelves = h > 420 * U ? [.36, .68] : [.55];
      for (const sk of shelves) {
        const sy = gy + gh * sk; seg(ctx, dx, sy, dx + gw, sy, L3, rgba(INK, .5));
        for (let k = 0; k < 3; k++) { const c = K.bcol(dc[Math.floor(r() * dc.length)], b), cx = dx + gw * (k + .5) / 3; if (r() < .5) { rrect(ctx, cx - 16 * U, sy - 34 * U, 32 * U, 34 * U, 6 * U * (1 - b)); fillStroke(ctx, c, L3); } else { rrect(ctx, cx - 14 * U, sy - 58 * U, 28 * U, 58 * U, 8 * U * (1 - b)); fillStroke(ctx, 'rgba(235,248,252,.9)', L3); ctx.fillStyle = c; ctx.fillRect(cx - 12 * U, sy - 30 * U, 24 * U, 28 * U); rrect(ctx, cx - 12 * U, sy - 66 * U, 24 * U, 10 * U, 3 * U); fillStroke(ctx, c, L3); } }
      }
      for (let k = 0; k < 2; k++) { const c = K.bcol(dc[Math.floor(r() * dc.length)], b); ellipse(ctx, dx + gw * (k + .5) / 2, gy + gh - 22 * U, gw * .2, 12 * U); fillStroke(ctx, c, L3); }
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.moveTo(dx + gw * .1, gy + gh); ctx.lineTo(dx + gw * .5, gy); ctx.lineTo(dx + gw * .7, gy); ctx.lineTo(dx + gw * .3, gy + gh); ctx.fill();
      ctx.restore();
      K.button(ctx, dx + (i % 2 ? 16 * U : gw - 16 * U), gy + gh - 20 * U, 9 * U, o.knob || '#C19428', { b, lw: 1.8 * U });
    }
    if (b > .5) K.studs(ctx, x0, y, w, col, (b - .5) * 2);
    if (o.top) { // baskets + jars on top
      for (let i = 0; i < n; i++) { const cx = x0 + dw * (i + .5); if (i % 2) { rrect(ctx, cx - 50 * U, y - 60 * U, 100 * U, 60 * U, 10 * U * (1 - b)); fillStroke(ctx, K.bcol('#B77028', b), L3); ctx.beginPath(); for (let k = 1; k < 4; k++) { ctx.moveTo(cx - 46 * U, y - 15 * k * U); ctx.lineTo(cx + 46 * U, y - 15 * k * U); } ctx.lineWidth = 2 * U; ctx.strokeStyle = rgba(INK, .35); ctx.stroke(); } else K.plant(ctx, cx, y, 110 * U, { kind: 'leafy', pot: '#F2F0EA', b, seed: i + 3, col: '#34AA32' }); }
    }
  };
  // stove(ctx, x, y, w, h, t, o) range cooker standing on y with a pot. o: { on, b, col, hoodY }
  K.stove = (ctx, x, y, w, h, t, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#F2F4F7', b), x0 = x - w / 2, on = !!o.on;
    panel(ctx, x0, y - h, w, h, col, { r: 6 * U * (1 - b), lw: L2 });
    // knobs
    for (let i = 0; i < 4; i++) { circle(ctx, x0 + w * (.2 + i * .2), y - h + 26 * U, 10 * U); fillStroke(ctx, K.bcol('#293252', b), L3); }
    // oven door + window
    panel(ctx, x0 + 14 * U, y - h + 52 * U, w - 28 * U, h - 78 * U, lighten(col, .02), { r: 6 * U * (1 - b), lw: L3 });
    rrect(ctx, x0 + 34 * U, y - h + 92 * U, w - 68 * U, h - 150 * U, 6 * U); ctx.fillStyle = on ? '#4A1E18' : '#212840'; ctx.fill(); ctx.lineWidth = L3; ctx.strokeStyle = INK; ctx.stroke();
    if (on) K.glow(ctx, x, y - h * .45, w * .5, '#CF6511', .45);
    rrect(ctx, x0 + 40 * U, y - h + 66 * U, w - 80 * U, 12 * U, 6 * U); fillStroke(ctx, K.bcol('#8D9DB1', b), L3);
    // cooktop
    const ty = y - h; pathPts(ctx, [[x0 - 4 * U, ty], [x0 + w + 4 * U, ty], [x0 + w - 6 * U, ty - 34 * U], [x0 + 6 * U, ty - 34 * U]]); fillStroke(ctx, K.bcol('#293252', b), L2);
    for (const bx of [.28, .72]) { ellipse(ctx, x0 + w * bx, ty - 17 * U, w * .14, 9 * U); ctx.lineWidth = L3; ctx.strokeStyle = on ? '#CF490C' : '#5E6781'; ctx.stroke(); }
    if (on) K.glow(ctx, x0 + w * .28, ty - 20 * U, 70 * U, '#CF590C', .6);
    // pot on the left burner
    const px = x0 + w * .28, pw = w * .34;
    rrect(ctx, px - pw / 2, ty - 92 * U, pw, 74 * U, 10 * U * (1 - b)); fillStroke(ctx, K.bcol('#C02916', b), L2);
    ellipse(ctx, px, ty - 92 * U, pw / 2 + 4 * U, 10 * U); fillStroke(ctx, K.bcol('#AD1910', b), L3); circle(ctx, px, ty - 104 * U, 8 * U); fillStroke(ctx, '#293252', L3);
    for (const sx of [-1, 1]) { rrect(ctx, px + sx * (pw / 2 + 12 * U) - 10 * U, ty - 78 * U, 20 * U, 12 * U, 5 * U); fillStroke(ctx, '#293252', L3); }
    if (on) for (let i = 0; i < 3; i++) { const ph = (t * .6 + i / 3) % 1; ctx.save(); ctx.globalAlpha = Math.sin(ph * Math.PI) * .7; K.blob(ctx, [[px + Math.sin(ph * 6 + i) * 18 * U, ty - 120 * U - ph * 160 * U, (12 + ph * 18) * U]], '#FFFFFF', 0); ctx.restore(); }
  };
  // sink(ctx, x, yTop, w, o) sink basin + faucet on a countertop whose top surface is at yTop. o: { b }
  K.sink = (ctx, x, yTop, w, o = {}) => {
    const b = o.b || 0, steel = K.bcol('#99A7BA', b);
    rrect(ctx, x - w / 2, yTop - 12 * U, w, 24 * U, 10 * U * (1 - b)); fillStroke(ctx, darken(steel, .25), L3);
    ctx.beginPath(); ctx.moveTo(x - 8 * U, yTop - 8 * U); ctx.lineTo(x - 8 * U, yTop - 86 * U); ctx.quadraticCurveTo(x - 8 * U, yTop - 104 * U, x + 14 * U, yTop - 104 * U); ctx.lineTo(x + 40 * U, yTop - 104 * U); ctx.lineTo(x + 40 * U, yTop - 88 * U); ctx.lineTo(x + 8 * U, yTop - 88 * U); ctx.lineTo(x + 8 * U, yTop - 8 * U); ctx.closePath(); fillStroke(ctx, steel, L3);
    for (const sx of [-34, 34]) { rrect(ctx, x + sx * U - 10 * U, yTop - 34 * U, 20 * U, 24 * U, 5 * U); fillStroke(ctx, steel, L3); }
  };

  // ---------------------------------------------------------------- bedroom
  // bed(ctx, x, yB, yF, w, o) bed with its head against the wall (headboard bottom yB) and its foot toward the
  //   camera (front face bottom yF): quilt-covered bed with a patch headboard.
  //   o: { col (blanket), col2, pattern: 'stars' (patchwork)|'stripes'|'bolts', wood (headboard), head (headboard panel), star, b, part: 'all'|'blanket' }
  //   -> { sit: [x, y] } feet spot for a character sitting up in bed (use over('bed') to tuck them in)
  K.bed = (ctx, x, yB, yF, w, o = {}) => {
    const b = o.b || 0, wood = K.bcol(o.wood || '#AA6220', b), bc = K.bcol(o.col || '#BE3521', b), pat = o.pattern || 'stars';
    const topB = yB - 120 * U, topF = yF - 100 * U, wb = w * .86, foldY = (o.sitY ?? (topB + topF) / 2 + 40 * U) - 62 * U;
    const L = (yy) => { const k = (yy - topB) / (topF - topB); return lerp(wb, w, k) / 2; };   // half width at y
    const blanket = () => {
      // top surface from the fold to the front edge, then the hanging front face
      const fy = Math.max(foldY, topB + 40 * U);
      pathPts(ctx, [[x - L(fy) - 6 * U, fy], [x + L(fy) + 6 * U, fy], [x + w / 2 + 10 * U, topF], [x + w / 2 + 10 * U, yF - 40 * U], [x - w / 2 - 10 * U, yF - 40 * U], [x - w / 2 - 10 * U, topF]]);
      const g = ctx.createLinearGradient(0, fy, 0, yF); g.addColorStop(0, lighten(bc, .08)); g.addColorStop(.55, bc); g.addColorStop(.56, darken(bc, .1)); g.addColorStop(1, darken(bc, .16)); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = L2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      seg(ctx, x - w / 2 - 10 * U, topF, x + w / 2 + 10 * U, topF, L3, rgba(INK, .6));
      // fold-over band
      pathPts(ctx, [[x - L(fy) - 6 * U, fy], [x + L(fy) + 6 * U, fy], [x + L(fy + 40 * U) + 8 * U, fy + 40 * U], [x - L(fy + 40 * U) - 8 * U, fy + 40 * U]]); fillStroke(ctx, K.bcol('#FFF8EC', b), L3);
      // patchwork quilt on the front face (squares in the blanket colour family, stitched seams)
      const fh = yF - 40 * U - topF;
      if (b <= .5 && pat !== 'stripes') {
        const qc = [bc, lighten(bc, .18), mixc(bc, '#FFF6E0', .55), o.col2 || mixc(bc, '#5390C5', .45)];
        K.patchworkRect(ctx, x - w / 2 - 10 * U, topF, w + 20 * U, fh, Math.max(40 * U, fh / 2), qc, 5);
        ctx.beginPath(); ctx.rect(x - w / 2 - 10 * U, topF, w + 20 * U, fh); ctx.lineWidth = L2; ctx.strokeStyle = INK; ctx.stroke();
        if (pat === 'bolts') for (let i = 0; i < 2; i++) K.patch(ctx, x - w * .2 + i * w * .4, topF + fh * .5, Math.min(26 * U, fh * .3), 'circle', '#F0DA6C', { b });
      } else if (pat === 'stripes') { ctx.save(); ctx.beginPath(); ctx.rect(x - w / 2 - 10 * U, topF, w + 20 * U, fh); ctx.clip(); ctx.fillStyle = rgba('#FFFFFF', .35); for (let yy = topF + 14 * U; yy < yF; yy += 36 * U) ctx.fillRect(x - w, yy, w * 2, 12 * U); ctx.restore(); }
      // quilted diamond stitching on the top surface
      if (b <= .5) { ctx.save(); pathPts(ctx, [[x - L(fy + 40 * U) - 8 * U, fy + 40 * U], [x + L(fy + 40 * U) + 8 * U, fy + 40 * U], [x + w / 2 + 10 * U, topF], [x - w / 2 - 10 * U, topF]]); ctx.clip(); K.quilt(ctx, x - w, fy, w * 2, topF - fy + 4 * U, 64 * U, rgba(K.THREAD, .8)); ctx.restore(); }
      if (b > .5) K.studs(ctx, x - w / 2 - 10 * U, topF, w + 20 * U, bc, (b - .5) * 2);
    };
    if (o.part === 'blanket') { blanket(); return; }
    K.shadow(ctx, x, yF, w * .62, 24 * U, .22);
    // headboard
    // patch headboard: a padded arch with three sewn patches and the gold Patch star (o.star)
    K.archPanel(ctx, x - wb / 2 - 20 * U, yB - 380 * U, wb + 40 * U, 380 * U, wood, { b, lw: L2, stitch: b <= .5 ? K.THREAD : null, in: 14 * U });
    if (b <= .5) {
      const hc = o.head || '#FFF6E0';
      K.archPanel(ctx, x - wb / 2 + 22 * U, yB - 336 * U, wb - 44 * U, 210 * U, hc, { b, lw: L3 });
      ctx.save(); K.archPath(ctx, x - wb / 2 + 22 * U, yB - 336 * U, wb - 44 * U, 210 * U); ctx.clip(); K.quilt(ctx, x - wb / 2, yB - 340 * U, wb, 220 * U, 50 * U, rgba(darken(hc, .25), .8), { tufts: darken(hc, .3) }); ctx.restore();
      if (o.star !== false) K.patchStar(ctx, x, yB - 250 * U, 52 * U, { b });
      K.patch(ctx, x - wb * .3, yB - 200 * U, 24 * U, 'heart', '#C84F44', { b }); K.patch(ctx, x + wb * .3, yB - 200 * U, 22 * U, 'circle', '#5390C5', { b });
    }
    // mattress top (sheet) + pillow
    pathPts(ctx, [[x - wb / 2, topB], [x + wb / 2, topB], [x + w / 2, topF], [x - w / 2, topF]]); fillStroke(ctx, K.bcol('#F4F6FB', b), L2);
    rrect(ctx, x - wb * .36, topB - 54 * U, wb * .72, 92 * U, 36 * U * (1 - b)); fillStroke(ctx, K.bcol('#FFFFFF', b), L2);
    ctx.fillStyle = rgba('#8FA3C2', .6); rrect(ctx, x - wb * .3, topB + 10 * U, wb * .6, 18 * U, 9 * U); ctx.fill();
    // legs + front frame
    for (const sx of [-1, 1]) { rrect(ctx, x + sx * (w / 2 - 6 * U) - 14 * U, yF - 60 * U, 28 * U, 60 * U, 4 * U); fillStroke(ctx, darken(wood, .1), L2); }
    rrect(ctx, x - w / 2 - 4 * U, yF - 70 * U, w + 8 * U, 34 * U, 6 * U * (1 - b)); fillStroke(ctx, wood, L2);
    blanket();
    return { sit: [x, foldY + 62 * U] };
  };
  // bunk(ctx, x, y, w, o) wooden bunk bed side-on standing on y. o: { col, col2 (blankets), wood, b, part: 'all'|'top'|'bottom' }
  //   o.star: gold Patch star on the top guard rail.
  //   -> { top: [x, y], bottom: [x, y] } feet spots for sitting in each bunk (over('bunkTop'|'bunkBottom') tucks in)
  K.bunk = (ctx, x, y, w, o = {}) => {
    const b = o.b || 0, wood = K.bcol(o.wood || '#B77028', b), c1 = K.bcol(o.col || '#394EBB', b), c2 = K.bcol(o.col2 || '#C6718E', b);
    const lowT = y - 130 * U, upT = y - 610 * U, post = 30 * U, x0 = x - w / 2, x1 = x + w / 2;
    const deck = (top, c, guard) => {
      // blanket front over the sitter's legs
      rrect(ctx, x0 + post, top - 26 * U, w - 2 * post, 80 * U, 14 * U * (1 - b)); fillStroke(ctx, c, L2);
      ctx.fillStyle = rgba('#FFFFFF', .3); ctx.fillRect(x0 + post + 10 * U, top - 18 * U, w - 2 * post - 20 * U, 10 * U);
      rrect(ctx, x0 + post * .6, top + 40 * U, w - post * 1.2, 34 * U, 4 * U * (1 - b)); fillStroke(ctx, wood, L2);
      if (guard) { for (let i = 0; i < 2; i++) { rrect(ctx, x0 + post, top - 120 * U + i * 46 * U, w * .62, 18 * U, 6 * U * (1 - b)); fillStroke(ctx, wood, L2); } }
      if (guard && o.star && b <= .5) K.patchStar(ctx, x0 + post + w * .31, top - 88 * U, 30 * U, { b });
      if (b <= .5) K.stitchRect(ctx, x0 + post, top - 26 * U, w - 2 * post, 80 * U, 14 * U, K.THREAD, { in: 8 * U, dash: .7 });
      if (b > .5) K.studs(ctx, x0 + post, top - 26 * U, w - 2 * post, c, (b - .5) * 2);
    };
    if (o.part === 'top') { deck(upT, c1, true); return; }
    if (o.part === 'bottom') { deck(lowT, c2, false); return; }
    K.shadow(ctx, x, y, w * .58, 22 * U, .2);
    for (const px of [x0, x1 - post]) { rrect(ctx, px, upT - 190 * U, post, y - upT + 190 * U, 8 * U * (1 - b)); fillStroke(ctx, wood, L2); }
    // pillows + sheets
    for (const top of [lowT, upT]) { rrect(ctx, x0 + post + 20 * U, top - 90 * U, 160 * U, 80 * U, 30 * U * (1 - b)); fillStroke(ctx, K.bcol('#FFFFFF', b), L2); rrect(ctx, x0 + post, top - 40 * U, w - 2 * post, 40 * U, 10 * U); fillStroke(ctx, K.bcol('#F4F6FB', b), L3); }
    deck(upT, c1, true); deck(lowT, c2, false);
    // ladder
    const lx = x1 - post - 90 * U;
    for (const sx of [lx, lx + 70 * U]) { rrect(ctx, sx, upT - 10 * U, 16 * U, y - upT + 10 * U, 5 * U); fillStroke(ctx, wood, L3); }
    for (let yy = upT + 60 * U; yy < y - 20 * U; yy += 90 * U) { rrect(ctx, lx, yy, 86 * U, 14 * U, 5 * U); fillStroke(ctx, lighten(wood, .05), L3); }
    for (const px of [x0, x1 - post]) { circle(ctx, px + post / 2, upT - 196 * U, post * .62); fillStroke(ctx, wood, L2); }
    return { top: [x - w * .12, upT + 62 * U], bottom: [x - w * .12, lowT + 62 * U] };
  };
  // desk(ctx, x, y, w, h, o) desk standing on y (centre x) with a drawer unit. o: { col, b, side: 1|-1 } -> top y
  K.desk = (ctx, x, y, w, h, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#AD6924', b), side = o.side || 1, x0 = x - w / 2, d = 40 * U;
    K.shadow(ctx, x, y, w * .58, 16 * U, .18);
    const dwx = side > 0 ? x0 + w - 170 * U : x0 + 10 * U;
    K.cube(ctx, dwx, y, 160 * U, h - 22 * U, 0, darken(col, .04), { b, studs: false });
    for (let i = 0; i < 3; i++) { panel(ctx, dwx + 12 * U, y - h + 34 * U + i * (h - 60 * U) / 3, 136 * U, (h - 60 * U) / 3 - 10 * U, lighten(col, .05), { r: 4 * U * (1 - b), lw: L3 }); K.button(ctx, dwx + 80 * U, y - h + 34 * U + i * (h - 60 * U) / 3 + (h - 60 * U) / 6 - 5 * U, 10 * U, '#FFF6E0', { b, lw: 1.8 * U }); }
    const lx = side > 0 ? x0 + 14 * U : x0 + w - 34 * U; rrect(ctx, lx, y - h, 20 * U, h, 4 * U); fillStroke(ctx, darken(col, .1), L2);
    pathPts(ctx, [[x0 - 8 * U, y - h], [x0 + w + 8 * U, y - h], [x0 + w + 8 * U - d * .3, y - h - d], [x0 - 8 * U + d * .3, y - h - d]]); fillStroke(ctx, lighten(col, .14), L2);
    panel(ctx, x0 - 10 * U, y - h, w + 20 * U, 24 * U, col, { r: 5 * U * (1 - b), lw: L2 });
    if (b > .5) K.studsTop(ctx, x0, x0 + w, y - h - d * .5, lighten(col, .14), (b - .5) * 2, 5 * U);
    return y - h - d * .5;
  };
  // toyChest(ctx, x, y, w, h, o) sewing-box toy chest (scalloped lid, button clasp, spool + yarn) with a teddy peeking out. o: { col, b, label }
  K.toyChest = (ctx, x, y, w, h, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#4EA29A', b);
    ctx.save(); ctx.translate(x - w * .15, y - h + 30 * U); K.item(ctx, 'teddy', 3, b); ctx.restore();
    if (b <= .5) { K.spool(ctx, x + w * .28, y - h + 12 * U, 40 * U, 54 * U, '#C18F49', '#C84F44', { b }); K.yarnBall(ctx, x + w * .05, y - h + 2 * U, 22 * U, '#9267AD', { b }); }
    K.cube(ctx, x - w / 2, y, w, h, 30 * U, col, { b });
    if (b <= .5) { ctx.save(); rrect(ctx, x - w / 2, y - h, w, h, 4 * U); ctx.clip(); K.gingham(ctx, x - w / 2, y - h * .42, w, h * .42, '#FFFFFF', 13 * U, .35); ctx.restore(); K.stitchRect(ctx, x - w / 2, y - h, w, h, 4 * U, K.THREAD, { in: 10 * U, dash: .7 }); }
    // scalloped lid band + a button clasp
    rrect(ctx, x - w / 2 - 8 * U, y - h - 6 * U, w + 16 * U, 28 * U, 10 * U * (1 - b)); fillStroke(ctx, darken(col, .1), L2);
    K.scallop(ctx, x - w / 2 - 4 * U, x + w / 2 + 4 * U, y - h + 22 * U, 12 * U, darken(col, .1), { b, local: true });
    K.button(ctx, x, y - h + 26 * U, 16 * U, K.GOLD, { b, lw: L3 });
    text(ctx, o.label || 'TOYS', x, y - h * .5 + 4 * U, h * .24, '#FFFFFF', INK, 5 * U, TITLE, 400);
  };

  // ---------------------------------------------------------------- neighbourhood
  // Patch Lane: muted candy houses, soft roofs, pastel arched doors
  const _b_WALLS = ['#F084AB', '#73C0F0', '#AEE063', '#F5B66E', '#AD93F5', '#4ECCBB', '#F5D867'];
  const _b_ROOFS = ['#7A4FD0', '#178F86', '#E2603A', '#2C479E', '#BD871C', '#C24A86'];
  const _b_DOORS = ['#C84F44', '#4EA29A', '#5390C5', '#C19428', '#9267AD', '#FFF6E0'];
  // win(ctx, x, y, w, h, o) an arch-top house/building window (top-left). o: { lit, b, frame, shutters col, box (flower box), cross, oc }
  K.win = (ctx, x, y, w, h, o = {}) => {
    const b = o.b || 0, oc = o.oc || (c => c), fc = K.bcol(oc(o.frame || '#FFFFFF'), b), lw = o.lw ?? L3;
    if (o.shutters) { const sc = K.bcol(oc(o.shutters), b); for (const sx of [x - w * .36, x + w + w * .06]) { panel(ctx, sx, y, w * .3, h, sc, { r: 3 * U * (1 - b), lw }); ctx.beginPath(); for (let k = 1; k < 5; k++) { ctx.moveTo(sx + 5 * U, y + h * k / 5); ctx.lineTo(sx + w * .3 - 5 * U, y + h * k / 5); } ctx.lineWidth = 1.6 * U; ctx.strokeStyle = rgba(INK, .35); ctx.stroke(); } }
    K.archPanel(ctx, x - 6 * U, y - 6 * U, w + 12 * U, h + 12 * U, fc, { b, lw, flat: true });
    const lit = o.lit;
    ctx.save(); K.archPath(ctx, x + 4 * U, y + 4 * U, w - 8 * U, h - 8 * U, b); ctx.clip();
    if (lit) { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#CFB158'); g.addColorStop(1, '#CF9D3E'); ctx.fillStyle = g; }
    else { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, oc(b > .5 ? '#339DCF' : '#79ADCA')); g.addColorStop(1, oc(b > .5 ? '#6DB4CF' : '#E3F4FB')); ctx.fillStyle = g; }
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = lit ? 'rgba(255,255,255,.25)' : 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.moveTo(x + w * .15, y + h); ctx.lineTo(x + w * .55, y); ctx.lineTo(x + w * .72, y); ctx.lineTo(x + w * .32, y + h); ctx.fill();
    if (o.cross !== false) { const my = y + 4 * U + Math.min((w - 8 * U) / 2, (h - 8 * U) / 2) * (b > .5 ? 1 : 1); ctx.fillStyle = fc; ctx.fillRect(x + w / 2 - 4 * U, y, 8 * U, h); ctx.fillRect(x, my - 4 * U, w, 8 * U); ctx.beginPath(); ctx.rect(x + w / 2 - 4 * U, y, 8 * U, h); ctx.rect(x, my - 4 * U, w, 8 * U); ctx.lineWidth = 1.6 * U; ctx.strokeStyle = rgba(INK, .6); ctx.stroke(); }
    ctx.restore();
    K.archPath(ctx, x + 4 * U, y + 4 * U, w - 8 * U, h - 8 * U, b); ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke();
    if (lit && o.glow !== false) K.glow(ctx, x + w / 2, y + h / 2, w * 1.1, '#CF9E40', .35);
    K.cube(ctx, x - 12 * U, y + h + 14 * U, w + 24 * U, 12 * U, 6 * U, fc, { b, lw, studs: false });
    if (o.box) { const bx = K.bcol(oc('#A35D1D'), b); rrect(ctx, x - 6 * U, y + h + 14 * U, w + 12 * U, 26 * U, 4 * U); fillStroke(ctx, bx, lw); const fc2 = ['#CF7B94', '#CFB553', '#CF3624', '#FFFFFF']; for (let k = 0; k < 5; k++) { const fx = x + w * (k + .5) / 5; K.blob(ctx, [[fx, y + h + 10 * U, 9 * U]], oc('#35A72C'), 1.4 * U); circle(ctx, fx, y + h + 4 * U, 5 * U); fillStroke(ctx, oc(fc2[k % 4]), 1.4 * U); } }
  };
  // house(ctx, x, y, w, h, seed, o) procedural suburban house; (x, y) = bottom-centre of the front wall,
  //   w x h = front wall (roof goes above). Patch Lane look: muted candy walls, scalloped eaves, arched door with a sewn patch.
  //   Seed picks colours, roof (gable/hip/flat/gambrel), storeys, door,
  //   windows, shutters, flower boxes, chimney, porch, garage.
  //   o: { b, lit 0..1 (share of windows lit), door 0..1 open, far (thin lines, less detail), oc (colour map) } -> { door: [x, y] }
  K.house = (ctx, x, y, w, h, seed = 1, o = {}) => {
    const r = rng(seed * 7.31 + 2), b = o.b || 0, oc = o.oc || (c => c), lw = o.far ? L3 : L2;
    const wall = K.bcol(oc(_b_WALLS[Math.floor(r() * _b_WALLS.length)]), b), roof = K.bcol(oc(_b_ROOFS[Math.floor(r() * _b_ROOFS.length)]), b);
    const doorC = _b_DOORS[Math.floor(r() * _b_DOORS.length)], siding = r(), rk = ['gable', 'gable', 'hip', 'flat', 'gambrel', 'gable'][Math.floor(r() * 6)];
    const two = h > 380 * U, shutters = r() < .45 ? _b_ROOFS[Math.floor(r() * _b_ROOFS.length)] : null, boxes = r() < .4, chim = r() < .55, garage = !o.far && w > 620 * U && r() < .35;
    const x0 = x - w / 2, yT = y - h, ov = 34 * U;
    if (!o.far) K.shadow(ctx, x, y, w * .58, 20 * U, .16);
    // chimney behind the roof
    const rh = rk === 'flat' ? 40 * U : rk === 'gambrel' ? w * .36 : w * .3, cxm = x + w * (r() > .5 ? .25 : -.25);
    if (chim && rk !== 'flat') { rrect(ctx, cxm - 26 * U, yT - rh * .95, 52 * U, rh * .8, 3 * U); fillStroke(ctx, K.bcol(oc('#A12B1B'), b), lw); rrect(ctx, cxm - 32 * U, yT - rh * .98, 64 * U, 16 * U, 3 * U); fillStroke(ctx, K.bcol(oc('#882315'), b), lw); }
    // wall
    panel(ctx, x0, yT, w, h, wall, { r: 3 * U * (1 - b), lw });
    if (siding < .55 && b < .5) { ctx.beginPath(); for (let yy = yT + 26 * U; yy < y - 6 * U; yy += 26 * U) { ctx.moveTo(x0 + 3 * U, yy); ctx.lineTo(x0 + w - 3 * U, yy); } ctx.lineWidth = 1.6 * U; ctx.strokeStyle = rgba(darken(wall, .4), .25); ctx.stroke(); }
    else if (siding < .75 && b < .5) { ctx.beginPath(); for (let yy = yT + 22 * U, i = 0; yy < y - 6 * U; yy += 22 * U, i++) { ctx.moveTo(x0 + 3 * U, yy); ctx.lineTo(x0 + w - 3 * U, yy); for (let xx = x0 + (i % 2 ? 20 : 40) * U; xx < x0 + w; xx += 40 * U) { ctx.moveTo(xx, yy); ctx.lineTo(xx, yy - 22 * U); } } ctx.lineWidth = 1.4 * U; ctx.strokeStyle = rgba(darken(wall, .45), .22); ctx.stroke(); }
    if (b > .5) { ctx.beginPath(); for (let yy = yT + 60 * U; yy < y; yy += 60 * U) { ctx.moveTo(x0, yy); ctx.lineTo(x0 + w, yy); } ctx.lineWidth = L3; ctx.strokeStyle = rgba(INK, .25); ctx.stroke(); }
    // roof
    ctx.lineJoin = 'round';
    if (b > .5) {
      const steps = 3; for (let i = 0; i < steps; i++) { const ww = (w + 2 * ov) * (1 - i * .28), hh = rh / steps; panel(ctx, x - ww / 2, yT - hh * (i + 1), ww, hh + 2 * U, roof, { r: 2 * U, lw }); }
      K.studs(ctx, x - (w + 2 * ov) * .22, yT - rh, (w + 2 * ov) * .44, roof, 1);
    } else if (rk === 'gable') {
      pathPts(ctx, [[x0 - ov, yT + 6 * U], [x, yT - rh], [x0 + w + ov, yT + 6 * U]]); fillStroke(ctx, roof, lw);
      pathPts(ctx, [[x0 + ov * .4, yT + 2 * U], [x, yT - rh + ov * .9], [x0 + w - ov * .4, yT + 2 * U]]); fillStroke(ctx, lighten(wall, .05), lw);
      if (two || h > 300 * U) { if (o.far) { circle(ctx, x, yT - rh * .38, rh * .14); fillStroke(ctx, K.bcol(oc('#FFFFFF'), b), lw); } else K.button(ctx, x, yT - rh * .38, rh * .15, oc('#FFFBF2'), { b, lw }); circle(ctx, x, yT - rh * .38, rh * .07); fillStroke(ctx, o.lit && r() < o.lit ? '#CFA63E' : oc('#79ADCA'), L3); }
    } else if (rk === 'hip') {
      pathPts(ctx, [[x0 - ov, yT + 6 * U], [x0 + w * .22, yT - rh * .8], [x0 + w * .78, yT - rh * .8], [x0 + w + ov, yT + 6 * U]]); fillStroke(ctx, roof, lw);
      ctx.beginPath(); for (let k = 1; k < 4; k++) { const yy = yT + 6 * U - rh * .8 * k / 4; ctx.moveTo(lerp(x0 - ov, x0 + w * .22, k / 4), yy); ctx.lineTo(lerp(x0 + w + ov, x0 + w * .78, k / 4), yy); } ctx.lineWidth = 1.6 * U; ctx.strokeStyle = rgba(INK, .3); ctx.stroke();
    } else if (rk === 'gambrel') {
      pathPts(ctx, [[x0 - ov, yT + 6 * U], [x0 + w * .08, yT - rh * .55], [x, yT - rh], [x0 + w * .92, yT - rh * .55], [x0 + w + ov, yT + 6 * U]]); fillStroke(ctx, roof, lw);
    } else {
      panel(ctx, x0 - 14 * U, yT - rh, w + 28 * U, rh + 6 * U, roof, { r: 3 * U, lw });
    }
    if (b <= .5 && rk !== 'flat') { seg(ctx, x0 - ov, yT + 6 * U, x0 + w + ov, yT + 6 * U, lw * 2.2, INK); seg(ctx, x0 - ov + 2 * U, yT + 6 * U, x0 + w + ov - 2 * U, yT + 6 * U, lw * 1.1, darken(roof, .15)); }
    if (b <= .5) K.scallop(ctx, x0 - ov * .5, x0 + w + ov * .5, yT + 8 * U, o.far ? 12 * U : 16 * U, K.bcol(oc('#FFFBF2'), b), { local: true, lw: L3, dots: o.far ? null : oc(_b_DOORS[Math.floor(seed) % _b_DOORS.length]) });
    if (b <= .5 && !o.far) { ctx.beginPath(); ctx.moveTo(x0 + 12 * U, yT + 40 * U); ctx.lineTo(x0 + 12 * U, y - 22 * U); ctx.moveTo(x0 + w - 12 * U, yT + 40 * U); ctx.lineTo(x0 + w - 12 * U, y - 22 * U); K.stitch(ctx, rgba(K.THREAD, .9), 2.2 * U, .8); }
    // door + porch
    const dw = Math.min(110 * U, w * .2), dh = Math.min(230 * U, h * .55), dpos = garage ? (r() > .5 ? .28 : .72) : [.5, .3, .7][Math.floor(r() * 3)], dx = x0 + w * dpos;
    const fl = two ? h / 2 : h;
    if (garage) { const gx = dpos < .5 ? x0 + w * .55 : x0 + w * .08, gw = w * .37, gh = Math.min(fl * .7, 220 * U); panel(ctx, gx, y - gh, gw, gh, K.bcol(oc('#F3F1EC'), b), { r: 3 * U, lw }); ctx.beginPath(); for (let k = 1; k < 5; k++) { ctx.moveTo(gx + 6 * U, y - gh + gh * k / 5); ctx.lineTo(gx + gw - 6 * U, y - gh + gh * k / 5); } ctx.lineWidth = 1.6 * U; ctx.strokeStyle = rgba(INK, .4); ctx.stroke(); }
    ctx.fillStyle = K.bcol(oc('#D9D3C8'), b); ctx.fillRect(dx - dw * .9, y - 16 * U, dw * 1.8, 16 * U); ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.strokeRect(dx - dw * .9, y - 16 * U, dw * 1.8, 16 * U);
    const dc = K.bcol(oc(doorC), b), op = clamp(o.door || 0);
    K.archPanel(ctx, dx - dw / 2 - 10 * U, y - 16 * U - dh - 10 * U, dw + 20 * U, dh + 10 * U, K.bcol(oc('#FFFBF2'), b), { b, lw, flat: true });
    K.archPath(ctx, dx - dw / 2, y - 16 * U - dh, dw, dh, b); ctx.fillStyle = op > 0 ? (o.lit ? '#CF9F3C' : '#4A2F3F') : dc; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
    if (op > 0) { const lw2 = dw * Math.cos(op * 1.4); pathPts(ctx, [[dx - dw / 2, y - 16 * U - dh + dw / 2], [dx - dw / 2 + lw2, y - 16 * U - dh + dw / 2 - 6 * U * op], [dx - dw / 2 + lw2, y - 16 * U + 4 * U * op], [dx - dw / 2, y - 16 * U]]); fillStroke(ctx, dc, lw); }
    else if (!o.far) { K.patch(ctx, dx, y - 16 * U - dh * .62, dw * .2, ['heart', 'star', 'circle'][Math.floor(seed) % 3], oc(mixc(dc, '#FFFFFF', .45)), { b }); K.button(ctx, dx + dw * .3, y - 16 * U - dh * .3, 7 * U, '#C69B34', { b, lw: 1.6 * U }); K.archPath(ctx, dx - dw / 2 + 8 * U, y - 16 * U - dh + 8 * U, dw - 16 * U, dh - 8 * U, b); K.stitch(ctx, rgba(K.THREAD, .85), 2 * U, .6); }
    if (!o.far && b <= .5) { ctx.beginPath(); ctx.ellipse(dx, y - 16 * U - dh - 6 * U, dw * .9, 34 * U, 0, Math.PI, 0); ctx.closePath(); fillStroke(ctx, roof, lw); }
    // windows
    const ww = Math.min(120 * U, w * .2), wh = Math.min(130 * U, fl * .42), lit = o.lit || 0;
    const floors = two ? 2 : 1;
    for (let f = 0; f < floors; f++) {
      const wy = y - fl * f - fl * .62 - wh * .4, slots = Math.max(1, Math.floor(w / (ww * 2.1)));
      for (let i = 0; i < slots; i++) {
        const wx = x0 + w * (i + .5) / slots - ww / 2;
        if (f === 0 && Math.abs(wx + ww / 2 - dx) < dw + ww * .6) continue;
        if (f === 0 && garage && (dpos < .5 ? wx + ww > x0 + w * .52 : wx < x0 + w * .48)) continue;
        K.win(ctx, wx, wy, ww, wh, { lit: lit > 0 && hash1(seed * 3.7 + i * 1.3 + f * 7.1) < lit, b, shutters: !o.far && shutters, box: !o.far && boxes && f === 0, oc, lw: L3 });
      }
    }
    return { door: [dx, y] };
  };
  // building(ctx, x, y, w, h, seed, o) flat-roofed school wing (bottom-centre x, y): stitched wall panels, golden scalloped cornice.
  //   o: { col (wall), trim (cornice), floors, winW, winH, b, lit, brick (true = old brick courses), seams, cornice: true, base, winCol (frame) }
  K.building = (ctx, x, y, w, h, seed = 1, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#46C2B5', b), trim = K.bcol(o.trim || '#D1A53F', b), x0 = x - w / 2, yT = y - h, lw = o.lw ?? L2;
    panel(ctx, x0, yT, w, h, col, { r: 0, lw, hi: .04, lo: .1 });
    if (b < .5 && o.seams !== false) { ctx.beginPath(); for (let xx = x0 + 160 * U; xx < x0 + w - 60 * U; xx += 320 * U) { ctx.moveTo(xx, yT + 30 * U); ctx.lineTo(xx, y - 40 * U); } ctx.moveTo(x0 + 10 * U, yT + 36 * U); ctx.lineTo(x0 + w - 10 * U, yT + 36 * U); K.stitch(ctx, rgba(K.THREAD, .9), 2.4 * U, .8); }
    if (o.brick === true && b < .5) {
      ctx.save(); ctx.beginPath(); ctx.rect(x0, yT, w, h); ctx.clip(); ctx.beginPath();
      const bh = 24 * U, bw = 54 * U;
      for (let yy = yT + bh, i = 0; yy < y; yy += bh, i++) { ctx.moveTo(x0, yy); ctx.lineTo(x0 + w, yy); for (let xx = x0 + (i % 2 ? bw / 2 : 0); xx < x0 + w; xx += bw) { ctx.moveTo(xx, yy); ctx.lineTo(xx, yy - bh); } }
      ctx.lineWidth = 1.5 * U; ctx.strokeStyle = rgba(lighten(col, .5), .28); ctx.stroke(); ctx.restore();
    }
    if (b > .5) { ctx.beginPath(); for (let yy = yT + 80 * U; yy < y; yy += 80 * U) { ctx.moveTo(x0, yy); ctx.lineTo(x0 + w, yy); } ctx.lineWidth = L3; ctx.strokeStyle = rgba(INK, .25); ctx.stroke(); }
    const floors = o.floors || Math.max(1, Math.round(h / (260 * U))), fh = (h - 60 * U) / floors, ww = o.winW || 110 * U, wh = o.winH || Math.min(150 * U, fh * .6);
    const cols = Math.max(1, Math.floor(w / (ww * 1.9)));
    for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) {
      const wx = x0 + w * (i + .5) / cols - ww / 2, wy = y - 40 * U - fh * (f + 1) + (fh - wh) * .45;
      if (o.skip && o.skip(i, f, cols)) continue;
      K.win(ctx, wx, wy, ww, wh, { lit: (o.lit || 0) > 0 && hash1(seed * 5.1 + i * 2.3 + f * 9.7) < o.lit, b, frame: o.winCol || '#FFFFFF', lw: L3, glow: false });
    }
    // base + cornice
    panel(ctx, x0 - 6 * U, y - 34 * U, w + 12 * U, 34 * U, K.bcol(o.base || '#B6A890', b), { r: 0, lw });
    if (o.cornice !== false) { panel(ctx, x0 - 4 * U, yT - 34 * U, w + 8 * U, 26 * U, darken(trim, .08), { r: 0, lw }); panel(ctx, x0 - 18 * U, yT - 10 * U, w + 36 * U, 34 * U, trim, { r: 8 * U * (1 - b), lw }); K.scallop(ctx, x0 - 14 * U, x0 + w + 14 * U, yT + 24 * U, 18 * U, trim, { b, local: true, stitch: K.THREAD }); if (b > .5) K.studs(ctx, x0 - 4 * U, yT - 34 * U, w + 8 * U, trim, (b - .5) * 2); }
  };
  // car(ctx, x, y, w, seed, o) side-view car, bottom-centre (x, y) on the road, length w.
  //   o: { col, b, dir (1 faces right), spin (wheel angle), lights (on at night), faces [n] }
  K.car = (ctx, x, y, w, seed = 1, o = {}) => {
    const r = rng(seed * 3.3 + 1), b = o.b || 0, dir = o.dir || 1;
    const col = K.bcol(o.col || ['#3AA798', '#C0281D', '#1F5CBB', '#C69C33', '#7138BB', '#F0F0EC'][Math.floor(r() * 6)], b), h = w * .42, wr = h * .2;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
    K.shadow(ctx, 0, 2 * U, w * .52, 12 * U, .25);
    // cabin
    ctx.beginPath(); if (b > .5) ctx.rect(-w * .3, -h * 1.02, w * .5, h * .5); else { ctx.moveTo(-w * .34, -h * .55); ctx.lineTo(-w * .24, -h * .98); ctx.quadraticCurveTo(-w * .2, -h * 1.03, -w * .12, -h * 1.03); ctx.lineTo(w * .08, -h * 1.03); ctx.quadraticCurveTo(w * .14, -h * 1.03, w * .18, -h * .96); ctx.lineTo(w * .3, -h * .55); ctx.closePath(); }
    fillStroke(ctx, col, L2);
    for (const [a0, a1] of [[-w * .26, -w * .06], [-w * .03, w * .2]]) { ctx.beginPath(); if (b > .5) ctx.rect(a0 + 4 * U, -h * .95, a1 - a0 - 8 * U, h * .36); else { ctx.moveTo(a0 + (a0 < -w * .2 ? 6 * U : 0), -h * .6); ctx.lineTo(Math.max(a0, -w * .2), -h * .93); ctx.lineTo(Math.min(a1, w * .13), -h * .93); ctx.lineTo(a1 + (a1 > w * .15 ? -4 * U : 0), -h * .6); ctx.closePath(); } fillStroke(ctx, '#8EB6CA', L3); }
    if (o.faces) for (let i = 0; i < o.faces; i++) { const fx = -w * .16 + i * w * .23; rrect(ctx, fx - 22 * U, -h * .86, 44 * U, 40 * U, 10 * U); fillStroke(ctx, ['#EFC6A7', '#DDA880', '#A66C49'][i % 3], L3); ctx.fillStyle = INK; circle(ctx, fx - 8 * U, -h * .8, 3.5 * U); ctx.fill(); circle(ctx, fx + 8 * U, -h * .8, 3.5 * U); ctx.fill(); }
    // body
    if (b > .5) K.studs(ctx, -w * .48, -h * .58, w * .2, col, 1);
    rrect(ctx, -w * .5, -h * .6, w, h * .42, h * .16 * (1 - b) + 3 * U); fillStroke(ctx, col, L2);
    ctx.fillStyle = 'rgba(255,255,255,.3)'; rrect(ctx, -w * .42, -h * .55, w * .5, h * .06, 6 * U); ctx.fill();
    seg(ctx, -w * .05, -h * .58, -w * .05, -h * .22, L3, rgba(INK, .6)); rrect(ctx, w * .04, -h * .45, w * .06, h * .04, 3 * U); fillStroke(ctx, darken(col, .2), L3);
    rrect(ctx, w * .44, -h * .5, w * .06, h * .1, 4 * U); fillStroke(ctx, '#CFBF78', L3); rrect(ctx, -w * .5, -h * .5, w * .04, h * .1, 4 * U); fillStroke(ctx, '#CF2C1A', L3);
    if (o.lights) { ctx.save(); ctx.globalCompositeOperation = 'screen'; const g = ctx.createLinearGradient(w * .5, 0, w * 1.2, 0); g.addColorStop(0, 'rgba(255,240,180,.5)'); g.addColorStop(1, 'rgba(255,240,180,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(w * .5, -h * .5); ctx.lineTo(w * 1.2, -h * .8); ctx.lineTo(w * 1.2, 0); ctx.lineTo(w * .5, -h * .38); ctx.fill(); ctx.restore(); }
    rrect(ctx, -w * .52, -h * .26, w * 1.04, h * .1, 4 * U); fillStroke(ctx, K.bcol('#475272', b), L3);
    for (const wx of [-w * .3, w * .3]) {
      ctx.save(); ctx.translate(wx, -wr); circle(ctx, 0, 0, wr); fillStroke(ctx, '#232840', L2); circle(ctx, 0, 0, wr * .5); fillStroke(ctx, '#99A7BA', L3);
      ctx.rotate(o.spin || 0); ctx.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * wr * .45, Math.sin(a) * wr * .45); } ctx.lineWidth = 2 * U; ctx.strokeStyle = '#5F6D8C'; ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  };
  // bus(ctx, x, y, w, o) yellow school bus side view, bottom-centre (x, y). o: { b, dir, spin, faces (n heads), lights, sign }
  K.bus = (ctx, x, y, w, o = {}) => {
    const b = o.b || 0, dir = o.dir || 1, col = K.bcol(o.col || '#C69B34', b), h = w * .34, wr = h * .16;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
    K.shadow(ctx, 0, 2 * U, w * .52, 14 * U, .25);
    // hood
    rrect(ctx, w * .32, -h * .55, w * .2, h * .38, h * .08 * (1 - b)); fillStroke(ctx, col, L2);
    if (b > .5) K.studs(ctx, -w * .5, -h * 1.02, w * .82, col, 1);
    rrect(ctx, -w * .5, -h * 1.02, w * .84, h * .86, h * .1 * (1 - b)); fillStroke(ctx, col, L2);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; rrect(ctx, -w * .46, -h * .98, w * .6, h * .05, 5 * U); ctx.fill();
    const n = 6, ww = w * .1;
    for (let i = 0; i < n; i++) {
      const wx = -w * .45 + i * w * .12;
      rrect(ctx, wx, -h * .9, ww, h * .3, 5 * U * (1 - b)); fillStroke(ctx, '#8EB6CA', L3);
      if (o.faces && i < o.faces) { const fx = wx + ww / 2; ctx.save(); rrect(ctx, wx, -h * .9, ww, h * .3, 5 * U); ctx.clip(); rrect(ctx, fx - ww * .32, -h * .76, ww * .64, ww * .58, 8 * U); fillStroke(ctx, ['#EFC6A7', '#DDA880', '#A66C49', '#F8DEC8'][i % 4], L3); ctx.fillStyle = INK; circle(ctx, fx - ww * .12, -h * .69, 3 * U); ctx.fill(); circle(ctx, fx + ww * .12, -h * .69, 3 * U); ctx.fill(); rrect(ctx, fx - ww * .34, -h * .8, ww * .68, ww * .2, 6 * U); fillStroke(ctx, ['#6B3516', '#2E2230', '#AC560F', '#864319'][i % 4], L3); ctx.restore(); }
    }
    rrect(ctx, w * .24, -h * .9, w * .08, h * .52, 4 * U); fillStroke(ctx, '#8EB6CA', L3);
    for (const yy of [-h * .5, -h * .38]) seg(ctx, -w * .5, yy, w * .34, yy, 5 * U, INK);
    text(ctx, o.sign || 'SCHOOL BUS', -w * .1, -h * .27, h * .12, INK, INK, 0, TITLE, 400);
    rrect(ctx, w * .46, -h * .5, w * .05, h * .1, 4 * U); fillStroke(ctx, '#CFBF78', L3);
    rrect(ctx, -w * .53, -h * .24, w * 1.06, h * .08, 4 * U); fillStroke(ctx, '#293252', L3);
    for (const wx of [-w * .32, w * .36]) { ctx.save(); ctx.translate(wx, -wr); circle(ctx, 0, 0, wr); fillStroke(ctx, '#232840', L2); circle(ctx, 0, 0, wr * .5); fillStroke(ctx, '#99A7BA', L3); ctx.rotate(o.spin || 0); seg(ctx, -wr * .4, 0, wr * .4, 0, 2 * U, '#5F6D8C'); seg(ctx, 0, -wr * .4, 0, wr * .4, 2 * U, '#5F6D8C'); ctx.restore(); }
    // stop arm
    ctx.save(); ctx.translate(-w * .25, -h * .62); ctx.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + Math.PI / 8; ctx.lineTo(Math.cos(a) * h * .09, Math.sin(a) * h * .09); } ctx.closePath(); fillStroke(ctx, '#C0180C', L3); ctx.restore();
    ctx.restore();
  };
  // streetLamp(ctx, x, y, h, o) lamp post standing on y. o: { lit, b, col } -> light point
  K.streetLamp = (ctx, x, y, h, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#435B99', b), top = y - h;
    K.shadow(ctx, x, y, 34 * U, 8 * U, .2);
    rrect(ctx, x - 16 * U, y - 40 * U, 32 * U, 40 * U, 5 * U); fillStroke(ctx, col, L2);
    rrect(ctx, x - 7 * U, top + 40 * U, 14 * U, h - 70 * U, 5 * U); fillStroke(ctx, col, L2);
    ctx.beginPath(); ctx.moveTo(x, top + 50 * U); ctx.quadraticCurveTo(x, top, x + 50 * U, top + 4 * U); ctx.lineWidth = 16 * U; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 9 * U; ctx.strokeStyle = col; ctx.stroke();
    if (o.lit) { K.glow(ctx, x + 60 * U, top + 24 * U, 220 * U, '#CFAE51', .55); _b_cone(ctx, x + 60 * U, top + 30 * U, 50 * U, h - 30 * U, 300 * U); }
    ctx.beginPath(); if (b > .5) ctx.rect(x + 30 * U, top - 2 * U, 60 * U, 26 * U); else { ctx.moveTo(x + 30 * U, top + 22 * U); ctx.quadraticCurveTo(x + 60 * U, top - 14 * U, x + 92 * U, top + 22 * U); ctx.closePath(); }
    fillStroke(ctx, col, L2); ellipse(ctx, x + 61 * U, top + 24 * U, 24 * U, 7 * U); fillStroke(ctx, o.lit ? '#CFC07F' : '#E8EEF5', L3);
    if (b <= .5) { K.scallop(ctx, x + 32 * U, x + 90 * U, top + 22 * U, 7 * U, col, { local: true, lw: 1.8 * U }); K.button(ctx, x, y - 20 * U, 13 * U, K.GOLD, { lw: 1.8 * U }); }
    return [x + 60 * U, top + 24 * U];
  };
  // hydrant(ctx, x, y, s, o) fire hydrant standing on y (height s). o: { b }
  K.hydrant = (ctx, x, y, s = 90 * U, o = {}) => {
    const b = o.b || 0, c = K.bcol(o.col || '#C54538', b);
    K.shadow(ctx, x, y, s * .45, s * .1, .2);
    rrect(ctx, x - s * .3, y - s * .14, s * .6, s * .14, 3 * U); fillStroke(ctx, c, L3);
    rrect(ctx, x - s * .22, y - s * .8, s * .44, s * .68, 6 * U * (1 - b)); fillStroke(ctx, c, L2);
    rrect(ctx, x - s * .38, y - s * .6, s * .76, s * .16, 5 * U); fillStroke(ctx, c, L3);
    ctx.beginPath(); if (b > .5) ctx.rect(x - s * .25, y - s * 1.02, s * .5, s * .22); else ctx.arc(x, y - s * .8, s * .24, Math.PI, 0); ctx.closePath(); fillStroke(ctx, c, L2);
    rrect(ctx, x - s * .06, y - s * 1.1, s * .12, s * .1, 2 * U); fillStroke(ctx, c, L3);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x - s * .14, y - s * .74, s * .07, s * .5);
  };
  // mailbox(ctx, x, y, s, o) post mailbox. o: { b, col, flag }
  K.mailbox = (ctx, x, y, s = 150 * U, o = {}) => {
    const b = o.b || 0, c = K.bcol(o.col || '#1F5CBB', b);
    rrect(ctx, x - 7 * U, y - s * .7, 14 * U, s * .7, 3 * U); fillStroke(ctx, K.bcol('#904819', b), L3);
    ctx.beginPath(); if (b > .5) ctx.rect(x - s * .3, y - s, s * .6, s * .32); else { ctx.moveTo(x - s * .3, y - s * .68); ctx.lineTo(x - s * .3, y - s * .86); ctx.arc(x, y - s * .86, s * .3, Math.PI, 0); ctx.lineTo(x + s * .3, y - s * .68); ctx.closePath(); }
    fillStroke(ctx, c, L2);
    if (o.flag !== false) { rrect(ctx, x + s * .3, y - s * 1.08, 8 * U, s * .3, 2 * U); fillStroke(ctx, '#C0180C', L3); rrect(ctx, x + s * .3, y - s * 1.08, s * .14, s * .1, 2 * U); fillStroke(ctx, '#C0180C', L3); }
  };
  // flag(ctx, x, y, h, t, o) flag on a pole standing on y. o: { col, col2, b }
  K.flag = (ctx, x, y, h, t, o = {}) => {
    const b = o.b || 0, top = y - h, fw = h * .3, fh = fw * .62;
    rrect(ctx, x - 5 * U, top, 10 * U, h, 4 * U); fillStroke(ctx, K.bcol('#D9DEE8', b), L3);
    circle(ctx, x, top - 4 * U, 9 * U); fillStroke(ctx, K.bcol('#C6940A', b), L3);
    ctx.beginPath(); const n = 8;
    for (let i = 0; i <= n; i++) { const k = i / n, xx = x + 5 * U + k * fw, yy = top + 10 * U + Math.sin(k * 5 - t * 6) * fh * .08 * k; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
    for (let i = n; i >= 0; i--) { const k = i / n, xx = x + 5 * U + k * fw, yy = top + 10 * U + fh + Math.sin(k * 5 - t * 6 + .4) * fh * .08 * k; ctx.lineTo(xx, yy); }
    ctx.closePath(); fillStroke(ctx, K.bcol(o.col || '#0F45B6', b), L3);
    ctx.save(); ctx.clip(); ctx.fillStyle = K.bcol(o.col2 || '#C9A033', b); ctx.fillRect(x + 5 * U, top, fw * .3, fh + 40 * U); circle(ctx, x + fw * .62, top + 10 * U + fh * .5, fh * .22); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.restore();
  };

  // ---------------------------------------------------------------- school
  // board(ctx, x, y, w, h, t, o) wall board in a stitched frame with button corners, top-left (x, y).
  //   o: { kind: 'chalk'|'white'|'smart', text (\n lines) | fn(ctx, x, y, w, h, t), b, frame }
  K.board = (ctx, x, y, w, h, t, o = {}) => {
    const b = o.b || 0, kind = o.kind || 'chalk', fr = 22 * U, fc = K.bcol(o.frame || (kind === 'chalk' ? '#C19428' : '#D9DEE8'), b);
    ctx.fillStyle = rgba(INK, .12); ctx.fillRect(x + 10 * U, y + 12 * U, w, h);
    panel(ctx, x, y, w, h, fc, { r: 8 * U * (1 - b), lw: L2 });
    const ix = x + fr, iy = y + fr, iw = w - 2 * fr, ih = h - 2 * fr;
    const bg = kind === 'chalk' ? K.bcol('#22526E', b * .6) : kind === 'smart' ? '#12166B' : '#FBFCFD';
    const g = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih); g.addColorStop(0, lighten(bg, .06)); g.addColorStop(1, darken(bg, .06));
    ctx.fillStyle = g; ctx.fillRect(ix, iy, iw, ih);
    ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
    if (kind === 'chalk') { // eraser smudges
      ctx.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 5; i++) { ellipse(ctx, ix + iw * hash1(i * 3.1), iy + ih * hash1(i * 7.7), iw * .16, ih * .07, .2); ctx.fill(); }
    }
    if (typeof o.text === 'function') o.text(ctx, ix, iy, iw, ih, t);
    else {
      const lines = String(o.text ?? (kind === 'smart' ? 'TODAY: MATH\n7 x 8 = ?' : 'NO GAMES\nIN CLASS!')).split('\n'), n = lines.length;
      const fs = Math.min(ih / (n + 1.2), iw / Math.max(6, Math.max(...lines.map(l => l.length)) * .62));
      const col = kind === 'chalk' ? '#F4F1E6' : kind === 'smart' ? '#FFFFFF' : '#0C3199';
      lines.forEach((ln, i) => {
        const ty = iy + ih / 2 + (i - (n - 1) / 2) * fs * 1.2;
        if (kind === 'chalk') { ctx.globalAlpha = .35; text(ctx, ln, ix + iw / 2 + 2 * U, ty + 2 * U, fs, col, INK, 0, UIF, 600); ctx.globalAlpha = 1; }
        text(ctx, ln, ix + iw / 2, ty, fs, i === 0 && kind === 'smart' ? '#CFAE43' : col, INK, 0, kind === 'chalk' ? UIF : TITLE, kind === 'chalk' ? 600 : 400);
      });
      if (kind === 'chalk') { ctx.beginPath(); const uy = iy + ih / 2 + (n - 1) / 2 * fs * 1.2 + fs * .62; for (let k = 0; k <= 20; k++) { const xx = ix + iw * (.25 + k * .025); ctx.lineTo(xx, uy + Math.sin(k * 1.7) * 3 * U); } ctx.lineWidth = 3 * U; ctx.strokeStyle = rgba('#CA768D', .8); ctx.stroke(); }
    }
    if (kind !== 'chalk') { ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.moveTo(ix + iw * .6, iy); ctx.lineTo(ix + iw * .75, iy); ctx.lineTo(ix + iw * .5, iy + ih); ctx.lineTo(ix + iw * .35, iy + ih); ctx.fill(); }
    if (b > .3) { ctx.globalAlpha = clamp((b - .3) * 2); ctx.beginPath(); for (let xx = ix; xx < ix + iw; xx += 60 * U) { ctx.moveTo(xx, iy); ctx.lineTo(xx, iy + ih); } for (let yy = iy; yy < iy + ih; yy += 60 * U) { ctx.moveTo(ix, yy); ctx.lineTo(ix + iw, yy); } ctx.lineWidth = 1.5 * U; ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.stroke(); ctx.globalAlpha = 1; }
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = L3; ctx.strokeRect(ix, iy, iw, ih);
    if (b <= .5) { K.stitchRect(ctx, x, y, w, h, 8 * U, rgba(K.THREAD, .95), { in: fr * .45, lw: 2.2 * U, dash: .7 }); for (const [bx2, by2] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) K.button(ctx, bx2, by2, 15 * U, ['#C84F44', '#5390C5', '#9267AD', '#4EA29A'][(bx2 > x ? 1 : 0) + (by2 > y ? 2 : 0)], { lw: L3 }); }
    // tray
    K.cube(ctx, x - 10 * U, y + h + 14 * U, w + 20 * U, 18 * U, 14 * U, fc, { b, lw: L2, vx: x + w / 2 });
    if (kind === 'chalk') { for (const [cx, c] of [[.2, '#FFFFFF'], [.26, '#CA768D'], [.31, '#CFB150']]) { rrect(ctx, x + w * cx, y + h - 2 * U, 36 * U, 10 * U, 4 * U); fillStroke(ctx, c, 1.8 * U); } rrect(ctx, x + w * .7, y + h - 12 * U, 70 * U, 22 * U, 4 * U); fillStroke(ctx, '#293252', L3); ctx.fillStyle = '#F2F0EA'; ctx.fillRect(x + w * .7, y + h + 2 * U, 70 * U, 8 * U); }
    else { for (const [cx, c] of [[.2, '#C0180C'], [.25, '#2F6BFF'], [.3, '#22C46E']]) { rrect(ctx, x + w * cx, y + h - 4 * U, 44 * U, 14 * U, 6 * U); fillStroke(ctx, c, 1.8 * U); } }
    if (b > .5) K.studs(ctx, x, y, w, fc, (b - .5) * 2);
  };
  // alphabet(ctx, x0, x1, y, h, o) alphabet ribbon bunting along a wall (thread at y): stitched pennants with letters. o: { b, start }
  K.alphabet = (ctx, x0, x1, y, h, o = {}) => {
    const b = o.b || 0, cw = h * 1.05, gap = h * .14, L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', cols = ['#C84F44', '#4EA29A', '#C19428', '#5390C5', '#9267AD', '#CA768D'];
    const st = cw + gap, i0 = Math.floor((x0 - CX) / st), i1 = Math.ceil((x1 - CX) / st), sag = h * .12;
    // the thread, sagging a little between pins every 6 letters
    ctx.beginPath(); for (let i = i0; i <= i1; i++) { const xx = CX + i * st - gap / 2, k = (((i % 6) + 6) % 6) / 6; const yy = y + 4 * U + Math.sin(k * Math.PI) * sag; i === i0 ? ctx.moveTo(xx, yy) : ctx.lineTo(xx, yy); }
    ctx.lineWidth = 2.5 * U; ctx.strokeStyle = INK; ctx.stroke();
    for (let i = i0; i < i1; i++) {
      const x = CX + i * st, li = ((i + (o.start || 0)) % 26 + 26) % 26, c = K.bcol(cols[((i % 6) + 6) % 6], b), k = ((((i % 6) + 6) % 6) + .5) / 6, yy = y + 4 * U + Math.sin(k * Math.PI) * sag;
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + cw, yy);
      if (b > .5) { ctx.lineTo(x + cw, yy + h); ctx.lineTo(x, yy + h); } else { ctx.lineTo(x + cw, yy + h * .62); ctx.quadraticCurveTo(x + cw / 2, yy + h * 1.28, x, yy + h * .62); }
      ctx.closePath(); fillStroke(ctx, c, L3);
      if (b <= .5) { ctx.beginPath(); ctx.moveTo(x + 7 * U, yy + 7 * U); ctx.lineTo(x + cw - 7 * U, yy + 7 * U); ctx.lineTo(x + cw - 7 * U, yy + h * .58); ctx.quadraticCurveTo(x + cw / 2, yy + h * 1.12, x + 7 * U, yy + h * .58); ctx.closePath(); K.stitch(ctx, K.THREAD, 2 * U, .6); }
      if (b <= .5 && ((i % 6) + 6) % 6 === 0) K.button(ctx, x - gap / 2, y + 4 * U, 8 * U, '#FFF6E0', { lw: 1.6 * U });
      text(ctx, L[li] + L[li].toLowerCase(), x + cw / 2, yy + h * .42, h * .44, '#FFFFFF', INK, 4 * U, TITLE, 400);
    }
  };
  // corkboard(ctx, x, y, w, h, seed, o) felt notice board with stitched border and button pins (top-left). o: { b, title, frame, felt }
  K.corkboard = (ctx, x, y, w, h, seed = 1, o = {}) => {
    const b = o.b || 0, r = rng(seed * 11 + 3);
    panel(ctx, x, y, w, h, K.bcol(o.frame || '#C19428', b), { r: 14 * U * (1 - b), lw: L2 });
    ctx.fillStyle = K.bcol(o.felt || '#86BDA5', b); rrect(ctx, x + 16 * U, y + 16 * U, w - 32 * U, h - 32 * U, 8 * U * (1 - b)); ctx.fill();
    if (b <= .5) K.stitchRect(ctx, x + 16 * U, y + 16 * U, w - 32 * U, h - 32 * U, 8 * U, K.THREAD, { in: 7 * U, dash: .7 });
    const cols = ['#FFFFFF', '#CFBF58', '#79ADCA', '#CA8299', '#8CC584'], n = Math.max(3, Math.round(w * h / (140 * 120 * U * U)));
    for (let i = 0; i < n; i++) {
      const pw = (90 + r() * 50) * U, ph = (80 + r() * 50) * U, px = x + 26 * U + r() * Math.max(1, w - 52 * U - pw), py = y + 26 * U + r() * Math.max(1, h - 52 * U - ph);
      ctx.save(); ctx.translate(px + pw / 2, py); ctx.rotate((r() - .5) * .2);
      rrect(ctx, -pw / 2, 0, pw, ph, 2 * U); fillStroke(ctx, K.bcol(cols[i % cols.length], b), 1.8 * U);
      ctx.beginPath(); for (let k = 1; k < 4; k++) { ctx.moveTo(-pw * .35, ph * k / 4.5 + 8 * U); ctx.lineTo(pw * (.15 + .2 * r()), ph * k / 4.5 + 8 * U); } ctx.lineWidth = 2.2 * U; ctx.strokeStyle = rgba(INK, .35); ctx.stroke();
      K.button(ctx, 0, 6 * U, 8 * U, ['#C84F44', '#5390C5', '#C19428'][i % 3], { b, lw: 1.6 * U });
      ctx.restore();
    }
    if (o.title) { rrect(ctx, x + w * .25, y - 22 * U, w * .5, 44 * U, 14 * U); fillStroke(ctx, '#FFFDF6', L3); K.stitchRect(ctx, x + w * .25, y - 22 * U, w * .5, 44 * U, 14 * U, '#C06737', { in: 5 * U, lw: 1.8 * U, dash: .5 }); text(ctx, o.title, x + w / 2, y, 26 * U, INK, INK, 0, TITLE, 400); }
  };
  // teacherDesk(ctx, x, y, w, h, o) front-on teacher desk standing on y with the Patch star (o.star false = heart), apple, books, pencil cup. o: { b, col, star }
  K.teacherDesk = (ctx, x, y, w, h, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#A3551A', b), x0 = x - w / 2, d = 44 * U;
    K.shadow(ctx, x, y, w * .58, 18 * U, .2);
    pathPts(ctx, [[x0 - 10 * U, y - h], [x0 + w + 10 * U, y - h], [x0 + w - 4 * U, y - h - d], [x0 + 4 * U, y - h - d]]); fillStroke(ctx, lighten(col, .14), L2);
    const ty = y - h - d * .5;
    // items on top
    for (let i = 0; i < 4; i++) { rrect(ctx, x0 + w * .58 - i * 3 * U, ty - 22 * U - i * 20 * U, 130 * U, 20 * U, 3 * U); fillStroke(ctx, K.bcol(['#C03428', '#2C6CC0', '#C69934', '#5DAE6F'][i], b), L3); }
    rrect(ctx, x0 + w * .3, ty - 50 * U, 40 * U, 50 * U, 6 * U); fillStroke(ctx, K.bcol('#1F5CBB', b), L3); for (let k = 0; k < 3; k++) seg(ctx, x0 + w * .3 + 10 * U + k * 10 * U, ty - 50 * U, x0 + w * .3 + 4 * U + k * 16 * U, ty - 84 * U, 5 * U, ['#C69934', '#C02916', '#5DAE6F'][k]);
    if (b > .5) rrect(ctx, x0 + w * .12 - 26 * U, ty - 52 * U, 52 * U, 50 * U, 4 * U); else circle(ctx, x0 + w * .12, ty - 26 * U, 26 * U);
    fillStroke(ctx, K.bcol('#C0180C', b), L3); seg(ctx, x0 + w * .12, ty - 50 * U, x0 + w * .12 + 6 * U, ty - 64 * U, 4 * U); ellipse(ctx, x0 + w * .12 + 16 * U, ty - 58 * U, 12 * U, 6 * U, -.4); fillStroke(ctx, '#34AA32', 1.6 * U);
    panel(ctx, x0 - 12 * U, y - h, w + 24 * U, 26 * U, col, { r: 5 * U * (1 - b), lw: L2 });
    panel(ctx, x0, y - h + 24 * U, w, h - 24 * U, darken(col, .04), { r: 4 * U * (1 - b), lw: L2 });
    panel(ctx, x0 + 22 * U, y - h + 46 * U, w - 44 * U, h - 80 * U, col, { r: 8 * U * (1 - b), lw: L3 });
    if (b <= .5) K.stitchRect(ctx, x0 + 22 * U, y - h + 46 * U, w - 44 * U, h - 80 * U, 8 * U, K.THREAD, { in: 8 * U, dash: .7 });
    if (o.star !== false) K.patchStar(ctx, x, y - h / 2 + 14 * U, 40 * U, { b }); else K.patch(ctx, x, y - h / 2 + 14 * U, 34 * U, 'heart', '#C84F44', { b });
    if (b > .5) K.studsTop(ctx, x0 + 10 * U, x0 + w * .25, ty, lighten(col, .14), (b - .5) * 2, 5 * U);
    return ty;
  };
  // studentDesk(ctx, x, y, w, o) front-facing student desk (a seated kid sits behind it; feet at y - 10 U).
  //   o: { b, col, sticker: 'bolt'|'heart'|'star'|'smile', part: 'all'|'chair'|'desk', back (seen from behind: fg row) }
  K.studentDesk = (ctx, x, y, w, o = {}) => {
    const b = o.b || 0, col = K.bcol(o.col || '#1F5CBB', b), top = K.bcol('#C7AF80', b), h = 160 * U, d = 40 * U, x0 = x - w / 2, part = o.part || 'all';
    const chair = () => { const cc = K.bcol(o.chair || '#C07214', b); panel(ctx, x - w * .32, y - 260 * U, w * .64, 110 * U, cc, { r: 18 * U * (1 - b), lw: L2, gloss: true }); for (const sx of [-1, 1]) { rrect(ctx, x + sx * w * .26 - 6 * U, y - 160 * U, 12 * U, 150 * U, 4 * U); fillStroke(ctx, K.bcol('#6D7A99', b), L3); } };
    if (o.back) { // seen from behind (foreground row): chair back in front of the desk top
      K.shadow(ctx, x, y, w * .55, 16 * U, .2);
      for (const sx of [-1, 1]) { rrect(ctx, x + sx * (w / 2 - 20 * U) - 8 * U, y - h, 16 * U, h, 4 * U); fillStroke(ctx, K.bcol('#6D7A99', b), L2); }
      pathPts(ctx, [[x0 - 6 * U, y - h], [x0 + w + 6 * U, y - h], [x0 + w - 10 * U, y - h - d * 1.6], [x0 + 10 * U, y - h - d * 1.6]]); fillStroke(ctx, top, L2);
      rrect(ctx, x0 + w * .2, y - h - d * 1.2, w * .3, d * .9, 3 * U); fillStroke(ctx, K.bcol('#FFFFFF', b), L3); rrect(ctx, x0 + w * .58, y - h - d * 1.25, w * .2, d * .8, 3 * U); fillStroke(ctx, K.bcol('#C03428', b), L3);
      panel(ctx, x0 - 8 * U, y - h, w + 16 * U, 22 * U, darken(top, .08), { r: 4 * U * (1 - b), lw: L2 });
      const cc = K.bcol(o.chair || '#C07214', b);
      panel(ctx, x - w * .34, y - h + 40 * U, w * .68, 120 * U, cc, { r: 20 * U * (1 - b), lw: L2, gloss: true });
      if (b > .5) K.studs(ctx, x - w * .34, y - h + 40 * U, w * .68, cc, 1);
      return;
    }
    if (part !== 'desk') chair();
    if (part === 'chair') return;
    for (const sx of [-1, 1]) { rrect(ctx, x + sx * (w / 2 - 22 * U) - 8 * U, y - h, 16 * U, h, 4 * U); fillStroke(ctx, K.bcol('#6D7A99', b), L2); rrect(ctx, x + sx * (w / 2 - 22 * U) - 16 * U, y - 8 * U, 32 * U, 10 * U, 4 * U); fillStroke(ctx, K.bcol('#5E6781', b), L3); }
    pathPts(ctx, [[x0 - 6 * U, y - h], [x0 + w + 6 * U, y - h], [x0 + w - 4 * U, y - h - d], [x0 + 4 * U, y - h - d]]); fillStroke(ctx, top, L2);
    panel(ctx, x0 - 8 * U, y - h, w + 16 * U, 22 * U, darken(top, .06), { r: 4 * U * (1 - b), lw: L2 });
    panel(ctx, x0 + 10 * U, y - h + 20 * U, w - 20 * U, 70 * U, col, { r: 6 * U * (1 - b), lw: L2 });
    const sx = x + w * .3, sy = y - h + 55 * U, st = o.sticker || 'bolt';
    if (b <= .5) K.stitchRect(ctx, x0 + 10 * U, y - h + 20 * U, w - 20 * U, 70 * U, 6 * U, K.THREAD, { in: 7 * U, dash: .6 });
    if (b <= .5 && st !== 'bolt') K.patch(ctx, sx, sy, 22 * U, st === 'smile' ? 'circle' : st, { heart: '#C84F44', star: '#F0DA6C', smile: '#5390C5' }[st] || '#F0DA6C', { b });
    else circle(ctx, sx, sy, 20 * U), fillStroke(ctx, '#FFFFFF', L3);
    if (b <= .5 && st !== 'bolt') { if (st === 'smile') { ctx.beginPath(); ctx.arc(sx, sy + 2 * U, 7 * U, .3, Math.PI - .3); ctx.lineWidth = 2 * U; ctx.strokeStyle = INK; ctx.stroke(); } }
    else if (st === 'bolt') { pathPts(ctx, [[sx + 3 * U, sy - 14 * U], [sx - 8 * U, sy + 2 * U], [sx, sy + 2 * U], [sx - 4 * U, sy + 14 * U], [sx + 8 * U, sy - 3 * U], [sx, sy - 3 * U]]); fillStroke(ctx, '#C0180C', 1.4 * U); }
    else if (st === 'heart') { ctx.beginPath(); ctx.moveTo(sx, sy + 10 * U); ctx.bezierCurveTo(sx - 18 * U, sy - 2 * U, sx - 6 * U, sy - 16 * U, sx, sy - 6 * U); ctx.bezierCurveTo(sx + 6 * U, sy - 16 * U, sx + 18 * U, sy - 2 * U, sx, sy + 10 * U); fillStroke(ctx, '#FF5E7E', 1.4 * U); }
    else if (st === 'smile') { circle(ctx, sx, sy, 13 * U); fillStroke(ctx, '#CFAB36', 1.4 * U); ctx.beginPath(); ctx.arc(sx, sy + 2 * U, 6 * U, .3, Math.PI - .3); ctx.lineWidth = 1.8 * U; ctx.strokeStyle = INK; ctx.stroke(); }
    else K.sparkle(ctx, sx, sy, 14 * U, '#CFAB36');
    if (b > .5) K.studsTop(ctx, x0 + 10 * U, x0 + w - 10 * U, y - h - d * .5, top, (b - .5) * 2, 5 * U);
  };
  // lockers(ctx, x0, x1, yB, h, o) a bank of school lockers standing on yB. o: { w (one locker), seed, cols [..], open: {i: 0..1}, b, t, num0 }
  //   -> centres [x...] of the lockers
  K.lockers = (ctx, x0, x1, yB, h, o = {}) => {
    const b = o.b || 0, lw = o.w || 96 * U, n = Math.max(1, Math.floor((x1 - x0) / lw)), cols = o.cols || ['#C0281D', '#1F5CBB'], grp = o.group || 4, out = [];
    const yT = yB - h;
    panel(ctx, x0 - 8 * U, yT - 24 * U, n * lw + 16 * U, 24 * U, K.bcol('#B9BEC9', b), { r: 3 * U, lw: L2 });
    panel(ctx, x0 - 4 * U, yB - 34 * U, n * lw + 8 * U, 34 * U, K.bcol('#5E6781', b), { r: 0, lw: L2 });
    for (let i = 0; i < n; i++) {
      const x = x0 + i * lw, col = K.bcol(cols[Math.floor(i / grp) % cols.length], b), op = clamp((o.open && o.open[i]) || 0), dh = h - 40 * U;
      out.push(x + lw / 2);
      const draw = (X0, X1, s, a) => {
        const P = (u, v) => [lerp(X0, X1, u), lerp(yT + (a ? -6 * U * s * (u) : 0), yT + dh + (a ? 6 * U * s * u : 0), v)];
        const q = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)]; pathPts(ctx, q);
        const g = ctx.createLinearGradient(0, yT, 0, yT + dh); g.addColorStop(0, lighten(col, .08)); g.addColorStop(1, darken(col, .1)); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = L2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
        if (Math.abs(X1 - X0) > 30 * U) {
          ctx.beginPath(); for (let k = 0; k < 4; k++) { const A = P(.25, .08 + k * .035), B2 = P(.75, .08 + k * .035); ctx.moveTo(A[0], A[1]); ctx.lineTo(B2[0], B2[1]); } ctx.lineWidth = 4 * U; ctx.strokeStyle = rgba(INK, .55); ctx.stroke();
          const hp = P(.78, .55); K.button(ctx, hp[0], hp[1], 11 * U * Math.max(.5, Math.abs(X1 - X0) / lw), '#FFF6E0', { b, lw: 1.8 * U });
          if (!a && b <= .5) { rrect(ctx, X0 + 10 * U, yT + 10 * U, X1 - X0 - 20 * U, dh - 20 * U, 6 * U); K.stitch(ctx, rgba(K.THREAD, .85), 2 * U, .6); }
          const np = P(.5, .3); rrect(ctx, np[0] - 18 * U, np[1] - 10 * U, 36 * U, 20 * U, 3 * U); fillStroke(ctx, '#F4F1EA', 1.6 * U); text(ctx, String((o.num0 || 100) + i), np[0], np[1] + 1 * U, 13 * U, INK, INK, 0, FONT, 800);
          ctx.fillStyle = 'rgba(255,255,255,.22)'; const g1 = P(.12, .05), g2 = P(.12, .95); ctx.fillRect(g1[0], g1[1], 6 * U * Math.sign(X1 - X0), g2[1] - g1[1]);
        }
      };
      if (op > .01) {
        // inside
        ctx.fillStyle = '#332745'; ctx.fillRect(x + 3 * U, yT, lw - 6 * U, dh); ctx.strokeStyle = INK; ctx.lineWidth = L2; ctx.strokeRect(x + 3 * U, yT, lw - 6 * U, dh);
        seg(ctx, x + 6 * U, yT + dh * .25, x + lw - 6 * U, yT + dh * .25, 5 * U, '#6D7A99');
        K.books(ctx, x + 10 * U, yT + dh * .25 - 3 * U, lw - 20 * U, i + 3, { b, maxH: 70 * U });
        rrect(ctx, x + 14 * U, yT + dh * .45, lw - 28 * U, dh * .4, 14 * U); fillStroke(ctx, K.bcol(['#5DAE6F', '#C69934', '#8048BB'][i % 3], b), L3);
        const a = op * 1.7, ex = x + lw * Math.cos(a);
        draw(x, ex, Math.sin(a), true);
      } else draw(x, x + lw, 0, false);
    }
    if (b > .5) K.studs(ctx, x0 - 8 * U, yT - 24 * U, n * lw + 16 * U, '#B9BEC9', (b - .5) * 2);
    return out;
  };

// @@END
})();
