// =====================================================================================
//  PROPS library (v10): household things that become game objects. Each draw(ctx, w) puts the object's
//  BOTTOM CENTRE at (0, 0) and makes it about w wide, so a prop can rest on a floor point, ride a hand
//  (stage.js props: grab / toss) or float on lava as a platform. Outlines in the object's own dark tint.
// =====================================================================================
const PROP = {};
(function () {
  const ink = c => (typeof CP !== 'undefined' && CP.inkOf) ? CP.inkOf(c) : '#2A1E2E';
  const blk = (ctx, x, y, w, h, col, r, lw) => { rrect(ctx, x, y, w, h, r); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = ink(col); ctx.lineJoin = 'round'; ctx.stroke(); };
  const gloss = (ctx, x, y, w, h, a = .35) => { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#FFFFFF'; rrect(ctx, x, y, w, h, Math.min(w, h) / 2); ctx.fill(); ctx.restore(); };
  // sock: an L-shaped knit block with a cuff and two stripes; o.col, o.stripe
  PROP.sock = (o = {}) => (ctx, w, u, lw = 4 * U) => {
    const c = o.col || '#FFFFFF', st = o.stripe || '#FF4F6E', h = w * 1.1, lw2 = Math.max(2, w * .05);
    ctx.save(); if (o.mirror) ctx.scale(-1, 1); ctx.translate(-w * .2, 0);       // mirror: the toe points left
    const p = new Path2D();
    p.moveTo(-w * .22, -h); p.lineTo(w * .22, -h); p.lineTo(w * .22, -h * .36); p.quadraticCurveTo(w * .26, -h * .3, w * .4, -h * .3);
    p.lineTo(w * .55, -h * .3); p.quadraticCurveTo(w * .72, -h * .3, w * .72, -h * .15); p.quadraticCurveTo(w * .72, 0, w * .55, 0);
    p.lineTo(-w * .1, 0); p.quadraticCurveTo(-w * .22, 0, -w * .22, -h * .12); p.closePath();
    ctx.fillStyle = c; ctx.fill(p);
    ctx.save(); ctx.clip(p); ctx.fillStyle = st; ctx.fillRect(-w, -h * .86, w * 2, h * .1); ctx.fillRect(-w, -h * .68, w * 2, h * .1);
    ctx.fillStyle = 'rgba(0,0,0,.07)'; ctx.fillRect(w * .32, -h * .32, w, h * .4); ctx.restore();
    ctx.lineWidth = lw2; ctx.strokeStyle = ink(c); ctx.lineJoin = 'round'; ctx.stroke(p);
    blk(ctx, -w * .25, -h * 1.08, w * .5, h * .14, c, w * .05, lw2);
    gloss(ctx, -w * .14, -h * .55, w * .08, h * .22, .5);
    ctx.restore();
  };
  PROP.goldSock = () => (ctx, w, u, lw) => { PROP.sock({ col: '#FFC93C', stripe: '#FF8A1F' })(ctx, w, u, lw); ctx.save(); ctx.globalAlpha = .9; FX.icon && FX.icon(ctx, 'star', -w * .2, -w * .75, w * .14, { col: '#FFFFFF' }); ctx.restore(); };
  // laundry basket (v10.1): a woven tub seen a little from above, so its OPENING shows. Drawn in two parts so a
  // thrown object can go INSIDE it: part 'back' = the far rim + the dark interior (+ the laundry already in it),
  // part 'front' = the front wall, the near rim lip and the handle slots. No part = both (a carried basket).
  //   o.col, o.full (laundry heaped above the rim), o.fill (0..1 the laundry level inside, default .55)
  PROP.basket = (o = {}) => (ctx, w, u, lw = 4 * U, part, e = {}) => {
    const c = o.col || '#4EA29A', h = w * .62, lw2 = Math.max(2, w * .022), eh = w * .14, top = -h, ink2 = ink(c);
    const rimIn = (x0, x1) => { ctx.beginPath(); ctx.ellipse(0, top, w * .47, eh / 2, 0, x0, x1); };
    if (part !== 'front') {
      // far rim (a lighter band) and the interior
      ctx.beginPath(); ctx.ellipse(0, top, w * .54, eh * .72, 0, 0, TAU); ctx.fillStyle = mixc(c, '#FFFFFF', .22); ctx.fill(); ctx.lineWidth = lw2; ctx.strokeStyle = ink2; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, top, w * .47, eh / 2, 0, 0, TAU); ctx.fillStyle = mixc(c, '#14262A', .62); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.ellipse(0, top, w * .47, eh / 2, 0, 0, TAU); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,.08)'; for (let i = -4; i <= 4; i++) ctx.fillRect(i * w * .1 - w * .02, top - eh, w * .04, eh * 2);
      const fill = o.fill ?? .55, ly = top + eh * (1 - fill) * .9, sh = (o.shift || 0) * w * .12;   // shift: the load slides (-1..1)
      const cl = ['#FF7EB6', '#FFD23F', '#5CE1FF', '#FFFFFF', '#B89CFF'];
      for (let i = 0; i < 7; i++) { const x = -w * .4 + i * w * .135 + sh * (1 - Math.abs(i - 3) / 6), yy = ly + (i % 2) * eh * .14 - Math.abs(sh) * .15 * (i % 3); ctx.fillStyle = cl[i % cl.length]; rrect(ctx, x - w * .08, yy - eh * .1, w * .17, eh * .8, eh * .25); ctx.fill(); ctx.lineWidth = lw2 * .8; ctx.strokeStyle = 'rgba(40,30,50,.45)'; ctx.stroke(); }
      ctx.restore();
      if (o.full) for (let i = 0; i < 5; i++) { const n = o.missing && o.missing.includes(i); if (n) continue; const dx = sh * (1.3 - i * .15), dy = -Math.abs(sh) * (i % 2 ? .4 : .1); blk(ctx, -w * .4 + i * w * .17 + dx, top - eh * .55 - (i % 2) * eh * .35 + dy, w * .2, eh * .75, cl[i % cl.length], eh * .28, lw2); }
    }
    if (part !== 'back') {
      // front wall: tapered tub from the near rim down, woven bands, a shade at the base
      const p = new Path2D(); p.moveTo(-w * .5, top); p.ellipse(0, top, w * .5, eh / 2, 0, Math.PI, 0, true); p.lineTo(w * .42, 0); p.quadraticCurveTo(0, eh * .25, -w * .42, 0); p.closePath();
      ctx.fillStyle = c; ctx.fill(p);
      ctx.save(); ctx.clip(p);
      ctx.fillStyle = 'rgba(255,255,255,.16)'; for (let i = -4; i <= 4; i++) ctx.fillRect(i * w * .12 - w * .025, top - eh, w * .05, h + eh);
      ctx.fillStyle = 'rgba(0,0,0,.10)'; for (let j = 1; j < 4; j++) ctx.fillRect(-w, top + j * h * .23, w * 2, h * .035);
      ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(-w, -h * .22, w * 2, h * .3);
      ctx.restore();
      ctx.lineWidth = lw2; ctx.strokeStyle = ink2; ctx.lineJoin = 'round'; ctx.stroke(p);
      // near rim lip (the front half of the rim ring)
      ctx.beginPath(); ctx.ellipse(0, top, w * .54, eh * .72, 0, 0, Math.PI); ctx.ellipse(0, top, w * .47, eh / 2, 0, Math.PI, 0, true); ctx.closePath();
      ctx.fillStyle = mixc(c, '#FFFFFF', .3); ctx.fill(); ctx.lineWidth = lw2; ctx.strokeStyle = ink2; ctx.stroke();
      for (const sd of [-1, 1]) blk(ctx, sd * w * .33 - w * .07, top + h * .12, w * .14, h * .1, mixc(ink2, c, .2), h * .05, 0);
    }
  };
  // pillow (v10.1): a puffy cushion with piping, corner tufts and a centre button. o.press (0..1) compresses it
  // (flatter, wider, a dent where the foot is at o.dent: -1..1 across), o.col, o.pattern 'dots' | 'stripe'
  PROP.pillow = (o = {}) => (ctx, w, u, lw = 4 * U, part, e = {}) => {
    const c = o.col || '#FFF6E0', press = clamp(o.press ?? e.press ?? 0, 0, 1), h0 = w * (o.h ?? .36), h = h0 * (1 - .38 * press), ww = w * (1 + .1 * press), l2 = Math.max(2, w * .022);
    const dx = (o.dent ?? 0) * ww * .3, dent = h * .3 * press;
    const P = new Path2D();
    P.moveTo(-ww * .5, -h * .45);
    P.bezierCurveTo(-ww * .52, -h * .95, -ww * .4, -h * 1.02, -ww * .3, -h * 1.0);
    P.quadraticCurveTo(dx - ww * .15, -h * 1.05 + dent * .2, dx, -h + dent);
    P.quadraticCurveTo(dx + ww * .15, -h * 1.05 + dent * .2, ww * .3, -h * 1.0);
    P.bezierCurveTo(ww * .4, -h * 1.02, ww * .52, -h * .95, ww * .5, -h * .45);
    P.bezierCurveTo(ww * .52, -h * .05, ww * .4, 0, ww * .3, 0);
    P.lineTo(-ww * .3, 0); P.bezierCurveTo(-ww * .4, 0, -ww * .52, -h * .05, -ww * .5, -h * .45); P.closePath();
    ctx.fillStyle = c; ctx.fill(P);
    ctx.save(); ctx.clip(P);
    if (o.pattern === 'dots') { ctx.fillStyle = mixc(c, '#FFFFFF', .45); for (let i = -3; i <= 3; i++) for (let j = 0; j < 2; j++) { ctx.beginPath(); ctx.arc(i * ww * .14 + j * ww * .07, -h * (.3 + j * .35), w * .022, 0, TAU); ctx.fill(); } }
    if (o.pattern === 'stripe') { ctx.fillStyle = mixc(c, '#FFFFFF', .4); for (let i = -4; i <= 4; i++) ctx.fillRect(i * ww * .12, -h * 1.2, ww * .05, h * 1.4); }
    ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.fillRect(-ww, -h * .32, ww * 2, h * .4);                 // underside shade
    ctx.globalAlpha = .55; ctx.fillStyle = '#FFFFFF'; rrect(ctx, -ww * .36, -h * .9, ww * .28, h * .16, h * .08); ctx.fill(); ctx.globalAlpha = 1;
    ctx.restore();
    ctx.lineWidth = l2; ctx.strokeStyle = ink(c); ctx.lineJoin = 'round'; ctx.stroke(P);
    ctx.save(); ctx.setLineDash([w * .035, w * .028]); ctx.lineWidth = Math.max(1.5, w * .01); ctx.strokeStyle = ink(c); ctx.globalAlpha = .55;
    rrect(ctx, -ww * .42, -h * .86, ww * .84, h * .7, h * .3); ctx.stroke(); ctx.restore();
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * ww * .5, -h * .82); ctx.lineTo(sd * ww * .58, -h * .98); ctx.lineTo(sd * ww * .55, -h * .74); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = l2 * .8; ctx.strokeStyle = ink(c); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(dx * .5, -h * .55 + dent * .4, w * .028, 0, TAU); ctx.fillStyle = mixc(c, ink(c), .35); ctx.fill();
  };
  // a loose toy marble / ball on the floor (a slip hazard that must be SEEN before the slip): o.col
  PROP.ball = (o = {}) => (ctx, w) => { const c = o.col || '#FF5A7A'; ctx.beginPath(); ctx.arc(0, -w / 2, w / 2, 0, TAU); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = Math.max(2, w * .09); ctx.strokeStyle = ink(c); ctx.stroke(); ctx.save(); ctx.beginPath(); ctx.arc(0, -w / 2, w / 2, 0, TAU); ctx.clip(); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-w, -w * .56, w * 2, w * .14); ctx.restore(); ctx.globalAlpha = .6; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(-w * .16, -w * .7, w * .11, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; };
  // a stitched game platform (v10.2 obby identity): a thick quilted fabric slab with a stitched rim, corner buttons and
  //   a button checkpoint badge on its face; draws its TOP at -h (stand on at[1] - h). o.col, o.h (share of w, .32),
  //   o.badge ('button' | 'star' | null), o.dent: [x (-1..1 across), depth px] a soft dip where feet press it
  PROP.patchPlatform = (o = {}) => (ctx, w) => {
    const c = o.col || LOOK.c('safe.platform', '#43D4CC'), h = w * (o.h ?? .32), l2 = Math.max(2.5, w * .016), ti = w * .12, dk = mixc(c, '#1E3A48', .45);
    // side (front face)
    blk(ctx, -w / 2, -h + ti * .5, w, h - ti * .5, dk, w * .04, l2);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 1; i < 6; i++) ctx.fillRect(-w / 2 + i * w / 6 - w * .005, -h + ti, w * .01, h - ti * 1.2);
    // top (seen a little from above) with a stitched inner border
    const dent = o.dent || [0, 0];
    ctx.beginPath(); ctx.moveTo(-w / 2, -h + ti * .5); ctx.lineTo(-w / 2 + ti, -h - ti * .4); ctx.lineTo(w / 2 - ti, -h - ti * .4); ctx.lineTo(w / 2, -h + ti * .5); ctx.closePath();
    ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = l2; ctx.strokeStyle = ink(c); ctx.stroke();
    if (dent[1]) { ctx.save(); ctx.globalAlpha = .35; ctx.fillStyle = dk; ctx.beginPath(); ctx.ellipse(dent[0] * w * .4, -h + ti * .05, w * .14, Math.min(ti * .35, dent[1] * .6), 0, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.save(); ctx.setLineDash([w * .025, w * .02]); ctx.lineWidth = Math.max(1.5, w * .008); ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.moveTo(-w / 2 + ti * .9, -h + ti * .25); ctx.lineTo(-w / 2 + ti * 1.4, -h - ti * .15); ctx.lineTo(w / 2 - ti * 1.4, -h - ti * .15); ctx.lineTo(w / 2 - ti * .9, -h + ti * .25); ctx.closePath(); ctx.stroke(); ctx.restore();
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * (w / 2 - w * .07), -h * .45, w * .028, 0, TAU); ctx.fillStyle = '#FFF6E6'; ctx.fill(); ctx.lineWidth = l2 * .7; ctx.strokeStyle = ink(c); ctx.stroke(); }
    if (o.badge) { const r = Math.min(h * .32, w * .09), y = -h * .45; ctx.beginPath(); ctx.arc(0, y, r, 0, TAU); ctx.fillStyle = o.badge === 'star' ? LOOK.c('gold', '#FFD447') : '#FFF6E6'; ctx.fill(); ctx.lineWidth = l2; ctx.strokeStyle = ink(c); ctx.stroke(); for (const [dx, dy] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]]) { ctx.beginPath(); ctx.arc(dx * r, y + dy * r, r * .13, 0, TAU); ctx.fillStyle = dk; ctx.fill(); } }
  };
  // a round wall clock (for "late"): o.h, o.m (the time shown), o.col
  PROP.wallClock = (o = {}) => (ctx, w) => {
    const r = w / 2, c = o.col || '#FFF6E6', y = -r;
    ctx.beginPath(); ctx.arc(0, y, r, 0, TAU); ctx.fillStyle = o.rim || '#E2574C'; ctx.fill(); ctx.lineWidth = Math.max(2, w * .04); ctx.strokeStyle = ink(o.rim || '#E2574C'); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, y, r * .8, 0, TAU); ctx.fillStyle = c; ctx.fill();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ctx.fillStyle = '#3A2E3A'; ctx.beginPath(); ctx.arc(Math.sin(a) * r * .66, y - Math.cos(a) * r * .66, r * (i % 3 ? .03 : .06), 0, TAU); ctx.fill(); }
    const hh = ((o.h ?? 8) % 12 + (o.m ?? 59) / 60) / 12 * TAU, mm = (o.m ?? 59) / 60 * TAU;
    ctx.lineCap = 'round'; ctx.strokeStyle = '#3A2E3A';
    ctx.lineWidth = w * .07; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(Math.sin(hh) * r * .38, y - Math.cos(hh) * r * .38); ctx.stroke();
    ctx.lineWidth = w * .045; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(Math.sin(mm) * r * .6, y - Math.cos(mm) * r * .6); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, y, w * .05, 0, TAU); ctx.fillStyle = '#E2574C'; ctx.fill();
  };
  // a hanging star mobile (bedroom ceiling decoration that reacts to a bonk): drawn from its hook at (0, 0) down;
  //   o.swing (radians), o.len (string length in px)
  PROP.starMobile = (o = {}) => (ctx, w) => {
    const len = o.len ?? w * 1.6; ctx.save(); ctx.rotate(o.swing || 0);
    ctx.lineWidth = Math.max(1.5, w * .02); ctx.strokeStyle = '#6B5560'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-w * .55, len); ctx.lineTo(w * .55, len); ctx.stroke();
    for (const [dx, dl, c] of [[-w * .55, w * .45, '#FFD447'], [0, w * .2, '#7FD6F0'], [w * .55, w * .55, '#FF8FB4']]) { ctx.beginPath(); ctx.moveTo(dx, len); ctx.lineTo(dx, len + dl); ctx.stroke(); ctx.save(); ctx.translate(dx, len + dl + w * .18); FX.icon ? FX.icon(ctx, 'star', 0, 0, w * .2, { col: c }) : null; ctx.restore(); }
    ctx.restore();
  };
  // a comic book lying flat on the floor (a slip hazard that must be SEEN before the slip), seen a little from above:
  //   a thin slab with a bright cover, a title band and a star burst; o.col. About w wide, w * .2 tall.
  PROP.comic = (o = {}) => (ctx, w) => {
    const c = o.col || '#FF5A7A', th = w * .07, tp = w * .16, l2 = Math.max(2, w * .028);
    ctx.beginPath(); ctx.moveTo(-w * .5, -th); ctx.lineTo(-w * .42, -th - tp); ctx.lineTo(w * .5, -th - tp); ctx.lineTo(w * .42, -th); ctx.closePath();
    ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = l2; ctx.strokeStyle = ink(c); ctx.lineJoin = 'round'; ctx.stroke();
    ctx.save(); ctx.clip(); ctx.fillStyle = '#FFE14D'; ctx.fillRect(-w * .5, -th - tp, w, tp * .35); ctx.fillStyle = '#3E8EF7'; ctx.beginPath(); ctx.arc(w * .12, -th - tp * .4, tp * .32, 0, TAU); ctx.fill(); ctx.restore();
    blk(ctx, -w * .5, -th, w * .92, th, '#FFFFFF', th * .3, l2);
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(-w * .46, -th * .55, w * .84, th * .18);
  };
  // a toy car (a slip hazard): o.col
  PROP.toyCar = (o = {}) => (ctx, w) => { const c = o.col || '#3E8EF7', h = w * .42; blk(ctx, -w / 2, -h * .95, w, h * .6, c, h * .18, Math.max(2, w * .03)); blk(ctx, -w * .28, -h * 1.3, w * .5, h * .42, mixc(c, '#FFFFFF', .2), h * .12, Math.max(2, w * .03)); ctx.fillStyle = '#BFE9FF'; rrect(ctx, -w * .2, -h * 1.22, w * .16, h * .26, h * .05); ctx.fill(); rrect(ctx, w * .02, -h * 1.22, w * .14, h * .26, h * .05); ctx.fill(); for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * w * .28, -h * .3, h * .3, 0, TAU); ctx.fillStyle = '#2A2A36'; ctx.fill(); ctx.beginPath(); ctx.arc(sd * w * .28, -h * .3, h * .12, 0, TAU); ctx.fillStyle = '#D9D9E6'; ctx.fill(); } };
  // a stack of books (a staircase step)
  PROP.books = (o = {}) => (ctx, w, u, lw = 4 * U) => { const cols = o.cols || ['#C84F44', '#5390C5', '#F2B33D']; let y = 0; cols.forEach((c, i) => { const bw = w * (1 - i * .08), bh = w * .17; blk(ctx, -bw / 2 + (i % 2 ? w * .03 : -w * .02), y - bh, bw, bh, c, bh * .2, Math.max(2, w * .022)); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(bw * .3, y - bh * .75, bw * .12, bh * .5); y -= bh; }); };
  // t-shirt (laundry that flies out of the machine)
  PROP.shirt = (o = {}) => (ctx, w, u, lw = 4 * U) => { const c = o.col || '#FF7EB6', h = w * .8, l2 = Math.max(2, w * .03); const p = new Path2D(); p.moveTo(-w * .2, -h); p.lineTo(-w * .5, -h * .78); p.lineTo(-w * .38, -h * .52); p.lineTo(-w * .26, -h * .6); p.lineTo(-w * .26, 0); p.lineTo(w * .26, 0); p.lineTo(w * .26, -h * .6); p.lineTo(w * .38, -h * .52); p.lineTo(w * .5, -h * .78); p.lineTo(w * .2, -h); p.quadraticCurveTo(0, -h * .86, -w * .2, -h); p.closePath(); ctx.fillStyle = c; ctx.fill(p); ctx.lineWidth = l2; ctx.strokeStyle = ink(c); ctx.lineJoin = 'round'; ctx.stroke(p); if (o.star) { ctx.fillStyle = '#FFD23F'; rrect(ctx, -w * .1, -h * .62, w * .2, w * .2, w * .04); ctx.fill(); } };
  // washing machine "coin washer": a front-load block with a round door, a coin slot glow and a counter
  PROP.washer = (o = {}) => (ctx, w, u, lw = 4 * U) => {
    const c = o.col || '#F4F1EA', h = w * 1.12, l2 = Math.max(2, w * .02), shake = o.shake ? Math.sin((o.t || 0) * 70) * w * .015 * o.shake : 0;
    ctx.save(); ctx.translate(shake, 0);
    blk(ctx, -w / 2, -h, w, h, c, w * .08, l2);
    blk(ctx, -w / 2, -h, w, h * .2, mixc(c, '#5390C5', .35), w * .08, l2);
    for (let i = 0; i < 3; i++) blk(ctx, -w * .38 + i * w * .13, -h * .9, w * .08, w * .08, ['#FF4F6E', '#FFD23F', '#5CFF7A'][i], w * .04, l2 * .7);
    blk(ctx, w * .12, -h * .93, w * .3, h * .11, '#26304A', w * .03, l2 * .8);
    ctx.beginPath(); ctx.arc(0, -h * .45, w * .32, 0, TAU); ctx.fillStyle = '#B8C3D6'; ctx.fill(); ctx.lineWidth = l2 * 1.4; ctx.strokeStyle = ink(c); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -h * .45, w * .24, 0, TAU); ctx.fillStyle = o.glow ? mixc('#5CE1FF', '#FFD23F', o.glow) : '#5CA8D9'; ctx.fill(); ctx.stroke();
    // tumbling laundry inside
    ctx.save(); ctx.beginPath(); ctx.arc(0, -h * .45, w * .23, 0, TAU); ctx.clip();
    const sp = (o.t || 0) * (o.spin ?? 6); for (let i = 0; i < 4; i++) { const a = sp + i * TAU / 4; ctx.fillStyle = ['#FFFFFF', '#FF7EB6', '#FFD23F', '#FFFFFF'][i]; rrect(ctx, Math.cos(a) * w * .1 - w * .06, -h * .45 + Math.sin(a) * w * .1 - w * .05, w * .12, w * .1, w * .03); ctx.fill(); }
    ctx.restore();
    gloss(ctx, -w * .17, -h * .6, w * .08, w * .14, .5);
    ctx.restore();
  };
  // coin (a pickup that flies to the counter)
  PROP.coin = () => (ctx, w) => { ctx.beginPath(); ctx.arc(0, -w / 2, w / 2, 0, TAU); ctx.fillStyle = '#FFC93C'; ctx.fill(); ctx.lineWidth = Math.max(2, w * .08); ctx.strokeStyle = '#B27100'; ctx.stroke(); ctx.beginPath(); ctx.arc(0, -w / 2, w * .3, 0, TAU); ctx.stroke(); };
})();

// Hero close-up. Keep the cuff, hand, strap and dial in a single wrist coordinate system.
function drawSkipWatch(c,t) {
 const ink='#46291f', shade='#bf835b', skin='#dda880', spin=smooth(clamp((t-20.69)/.89));
 c.save();
 c.translate(-23,-5+2*Math.sin(t*2.8)); c.rotate(-.155+.026*Math.sin(t*3)-.065*Math.sin(Math.PI*spin));
 c.lineJoin='round';c.lineCap='round';
 function paint(fill,edge=ink,w=4){c.fillStyle=fill;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke()}}
 function box(x,y,w,h,r,fill,edge=ink,l=4){c.beginPath();c.roundRect(x,y,w,h,r);paint(fill,edge,l)}
 function path(d,fill,edge=ink,w=4){const p=new Path2D(d);c.fillStyle=fill;c.fill(p);if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(p)}}
 function stroke(d,col,w){c.strokeStyle=col;c.lineWidth=w;c.stroke(new Path2D(d))}
 function disc(r,col,edge=ink,w=3){c.beginPath();c.arc(0,0,r,0,Math.PI*2);paint(col,edge,w)}
 function grad(a,b,h){const g=c.createLinearGradient(0,-h,0,h);g.addColorStop(0,a);g.addColorStop(.78,b);g.addColorStop(1,b);return g}
 // A tucked thumb and a rounded block fist. Subtle breaks indicate the knuckles.
 path('M76 -56 Q111 -120 156 -112 L199 -90 Q210 -78 200 -53 L115 -22Z',shade);
 path('M-250 -94 L42 -80 Q64 -78 99 -92 Q111 -96 144 -96 L215 -96 Q248 -96 250 -68 L250 36 Q250 72 219 75 L141 85 Q121 87 99 77 L62 65 L-250 85Z',grad('#f3c198',skin,96));
 path('M-222 55 L61 43 Q83 46 114 58 Q136 69 219 53 Q241 50 248 33 Q248 68 218 73 L141 83 Q120 85 99 75 L62 63 L-222 82Z',shade,null);
 stroke('M116 -82 L209 -82 Q232 -82 234 -68','#ffdbb7',6);
 for(const y of [-47,-5,36])stroke('M248 '+y+' q-7 4 -20 1','#955331',3);
 stroke('M96 48 Q111 50 116 43','#b87350',3);
 box(-530,-112,425,221,19,grad('#49dc90','#16b867',110),'#124834',5);
 box(-143,-110,54,216,11,grad('#32d77c','#119957',96),'#15583c');
 stroke('M-129 -96 L-129 88','#71ebaa',3);stroke('M-470 -95 H-161','#82efb0',8);
 // Shadow follows the band, which wraps within the arm silhouette.
 box(-49,-81,117,150,10,'rgba(80,39,26,.21)',null);
 box(-54,-86,108,159,11,grad('#4a4453','#24212e',81),'#2c1920',4);
 for(const x of [-43,43]){c.setLineDash([6,5]);stroke('M'+x+' -79 v145','#be9055',2);c.setLineDash([])}
 c.scale(.86,.86);
 box(79,-14,19,27,5,'#d88726');box(-87,-69,174,143,24,'#a85d1e');
 box(-87,-76,174,142,23,grad('#fff09a','#f6af25',77));box(-78,-67,156,124,19,'#ffcf59','#ffefa1',3);
 c.translate(0,-5);disc(62,'#94602f');disc(57,'#fff6d9','#ffe7a0');
 for(let i=0;i<12;i++){c.rotate(Math.PI/6);box(-1.8,-52,3.6,i%3?6:10,1,ink,null)}
 c.fillStyle='#784124';c.font='900 14px Montserrat';c.textAlign='center';c.fillText('SKIP',0,32);
 function needle(a,h,w,col){c.save();c.rotate(a);stroke('M0 4 V-'+h,col,w);c.restore()}
 needle(-.95+spin*.52,27,7,'#483134');needle(.87+spin*2*Math.PI,40,4,'#483134');needle(1.7+.12*t+spin*4*Math.PI,45,2.5,'#ed5838');
 disc(6,'#ffc52b',ink,2);stroke('M-71 -48 Q-70 -60 -55 -60 H-25','#fff8dc',4);
 c.restore();
}
// =====================================================================================
//  V13 egg props (episode 3 "mystery egg", reusable): a collectible egg with rarity, owner colour and states.
//  PROP.egg(o) -> draw(ctx, w): bottom centre at (0, 0), w wide, ~1.3 w tall.
//    o: { col (shell colour), rarity 'COMMON'|'RARE'|'EPIC'|'LEGENDARY'|'MYTHIC' (rim light + pattern), t (seconds, for
//         shimmer / beep / wobble), seed, glow 0..1 (halo + rays), tape (crossed tape strips: the patched egg),
//         dent (a dented side), crack 0..1 (jagged crack grows), red 0..1 (the shell turns hot red from the cracks),
//         beep 0..1 (a red LED blinks at 4 Hz + red pulse), wobble 0..1, open 0..1 (the top shell lifts off),
//         inside: draw(ctx, w) (what the open egg reveals), plain (no pattern band) }
//  PROP.starNote({ text, sub }) -> draw(ctx, w): a golden stitched Patch-Star card (bottom centre at 0, 0).
//  PROP.tongs({ egg | eggOpts }) -> draw(ctx, w): kitchen tongs, optionally pinching an egg (a draw function, or PROP.egg options as data).
// =====================================================================================
(function () {
  const RIM = { COMMON: '#FFFFFF', RARE: '#8FC2FF', EPIC: '#E2B8FF', LEGENDARY: '#FFE38A', MYTHIC: '#FFB3D1' };
  const shell = (ctx, w, h) => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(w * .56, 0, w * .58, -h * .62, 0, -h); ctx.bezierCurveTo(-w * .58, -h * .62, -w * .56, 0, 0, 0); ctx.closePath(); };
  const zig = (ctx, w, h, y0, y1, n) => { ctx.beginPath(); ctx.moveTo(-w, -h * y0); for (let i = 0; i <= n; i++) ctx.lineTo(-w / 2 + i * w / n, -h * (i % 2 ? y1 : y0)); ctx.lineTo(w, -h * y0); };
  PROP.egg = (o = {}) => (ctx, w) => {
    const h = w * 1.3, t = o.t || 0, col = o.col || '#F2EAD6', lw = Math.max(2 * U, w * .045), seed = o.seed || 1;
    const red = clamp(o.red || 0), beepOn = (o.beep || 0) > 0 && (Math.floor(t * 8) % 2 === 0), open = clamp(o.open || 0);
    const rar = (o.rarity || 'COMMON').toUpperCase(), rim = RIM[rar] || '#FFFFFF';
    const base = red > 0 ? mixc(col, '#E8202F', red * .85) : col;
    ctx.save();
    // halo + rays (behind)
    const gl = clamp(o.glow || 0) + (beepOn ? .35 * o.beep : 0);
    if (gl > 0) {
      const gc = red > .3 || beepOn ? '#FF3040' : lighten(col, .45);
      ctx.save(); ctx.translate(0, -h * .5);
      if (o.rays !== false) { ctx.rotate(t * .5); ctx.fillStyle = rgba(gc, .2 * gl); for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(h * 1.5, -h * .13); ctx.lineTo(h * 1.5, h * .13); ctx.closePath(); ctx.fill(); } }
      ctx.restore();
      const g = ctx.createRadialGradient(0, -h * .5, h * .15, 0, -h * .5, h * 1.05); g.addColorStop(0, rgba(gc, .65 * gl)); g.addColorStop(1, rgba(gc, 0));
      ctx.fillStyle = g; ctx.fillRect(-h * 1.1, -h * 1.6, h * 2.2, h * 2.2);
    }
    if (o.wobble) ctx.rotate(Math.sin(t * 24) * .1 * o.wobble);
    // open: the inside first, then the bottom shell, then the lifted top shell
    const lift = easeOut(open) * h * .55, cutY = -h * .58;
    if (open > 0 && o.inside) { ctx.save(); ctx.translate(0, -h * .3 - lift * .55); const s = .4 + .6 * backOut(clamp(open * 1.3)); ctx.scale(s, s); o.inside(ctx, w * .9); ctx.restore(); }
    const body = (clipTop) => {
      ctx.save();
      if (clipTop !== null) { ctx.beginPath(); const zz = (yy) => { ctx.moveTo(-w, yy); for (let i = 0; i <= 6; i++) ctx.lineTo(-w * .5 + i * w / 6, cutY + (i % 2 ? -1 : 1) * h * .045); ctx.lineTo(w, yy); }; if (clipTop) { zz(-h * 1.1); ctx.lineTo(w, -h * 1.1); } else { zz(h * .1); ctx.lineTo(w, h * .1); } ctx.closePath(); ctx.clip(); }
      shell(ctx, w, h);
      const g = ctx.createLinearGradient(-w * .5, -h, w * .5, 0); g.addColorStop(0, lighten(base, .38)); g.addColorStop(.55, base); g.addColorStop(1, darken(base, .2));
      ctx.fillStyle = g; ctx.fill();
      ctx.save(); shell(ctx, w, h); ctx.clip();
      if (!o.plain) {
        zig(ctx, w, h, .54, .62, 8); ctx.lineTo(w, -h * .44); for (let i = 8; i >= 0; i--) ctx.lineTo(-w / 2 + i * w / 8, -h * (i % 2 ? .52 : .44)); ctx.closePath(); ctx.fillStyle = lighten(base, .55); ctx.fill();
        if (rar === 'LEGENDARY' || rar === 'MYTHIC') { ctx.fillStyle = rgba('#FFFFFF', .7); for (let i = 0; i < 4; i++) { const sx = (hash1(seed * 9 + i) - .5) * w * .6, sy = -h * (.2 + hash1(seed * 3 + i) * .6); if (CP.star) { CP.star(ctx, sx, sy, w * .07, 5); ctx.fill(); } else { circle(ctx, sx, sy, w * .05); ctx.fill(); } } }
        ctx.fillStyle = darken(base, .14); for (let i = 0; i < 5; i++) { circle(ctx, (hash1(seed, i) - .5) * w * .7, -h * (.1 + hash1(seed + 4, i) * .25 + (i % 2) * .52), w * (.045 + .04 * hash1(i, 3))); ctx.fill(); }
      } else { ctx.fillStyle = darken(base, .07); for (let i = 0; i < 6; i++) { circle(ctx, (hash1(seed, i) - .5) * w * .75, -h * (.15 + hash1(seed + 4, i) * .7), w * .03); ctx.fill(); } }
      // shimmer sweep (rarer = brighter and more often)
      const per = rar === 'COMMON' ? 9 : 2.2, k = ((t + seed * .37) % per) / .7;
      if (k < 1 && rar !== 'COMMON') { ctx.save(); ctx.rotate(-.5); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(-w * 1.2 + k * w * 2.4, -h * 1.4, w * .16, h * 2); ctx.restore(); }
      if (red > 0 || beepOn) { ctx.fillStyle = rgba('#FF2236', (beepOn ? .35 * o.beep : 0) + red * .2); ctx.fillRect(-w, -h * 1.2, w * 2, h * 1.4); }
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ellipse(ctx, -w * .19, -h * .73, w * .09, h * .12, -.45); ctx.fill();
      ctx.restore();
      // rim light by rarity, then the ink outline
      ctx.save(); shell(ctx, w, h); ctx.clip(); shell(ctx, w, h); ctx.lineWidth = lw * 2.4; ctx.strokeStyle = rgba(rim, rar === 'COMMON' ? .25 : .7); ctx.translate(w * .03, h * .02); ctx.stroke(); ctx.restore();
      shell(ctx, w, h); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      if (o.dent) { ctx.beginPath(); ctx.moveTo(w * .36, -h * .42); ctx.quadraticCurveTo(w * .22, -h * .36, w * .34, -h * .26); ctx.lineWidth = lw * .8; ctx.stroke(); ctx.fillStyle = 'rgba(0,0,0,.08)'; ellipse(ctx, w * .3, -h * .34, w * .06, h * .07); ctx.fill(); }
      if (o.tape) for (const [a, y] of [[.5, -h * .62], [-.42, -h * .38]]) {
        ctx.save(); ctx.translate(0, y); ctx.rotate(a); rrect(ctx, -w * .42, -w * .07, w * .84, w * .14, w * .02); ctx.fillStyle = 'rgba(245,226,170,.92)'; ctx.fill(); ctx.lineWidth = lw * .55; ctx.strokeStyle = rgba(INK, .55); ctx.stroke();
        ctx.setLineDash([w * .05, w * .04]); ctx.beginPath(); ctx.moveTo(-w * .36, 0); ctx.lineTo(w * .36, 0); ctx.lineWidth = lw * .4; ctx.strokeStyle = 'rgba(180,140,70,.8)'; ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      }
      const ck = clamp(o.crack || 0);
      if (ck > 0) {
        const r = rng(seed * 4.1 + 2); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (let j = 0; j < 2; j++) {
          ctx.beginPath(); let px = -w * (.38 - j * .1), py = -h * (.55 - j * .22); ctx.moveTo(px, py);
          const n = Math.round(2 + ck * 7); for (let i = 0; i < n; i++) { px += w * .085; py += (i % 2 ? -1 : 1) * h * .07 * (.6 + r()); ctx.lineTo(px, py); }
          if (red > 0 || o.beep) { ctx.lineWidth = lw * 2.6; ctx.strokeStyle = rgba('#FF4A2E', .55 + .4 * red); ctx.stroke(); }
          ctx.lineWidth = lw * 1.1; ctx.strokeStyle = red > .5 ? '#FFE27D' : INK; ctx.stroke();
          if (ck < .6) break;
        }
      }
      ctx.restore();
    };
    if (open > 0) { body(false); ctx.save(); ctx.translate(w * .1 * open, -lift); ctx.rotate(-.5 * easeOut(open)); ctx.translate(0, 0); body(true); ctx.restore(); }
    else body(null);
    // the beeping LED on top
    if (o.beep) { const ly = -h * .9; circle(ctx, w * .12, ly, w * .07); fillStroke(ctx, beepOn ? '#FF2A3A' : '#7A1520', lw * .7); if (beepOn) { const g = ctx.createRadialGradient(w * .12, ly, 0, w * .12, ly, w * .35); g.addColorStop(0, 'rgba(255,60,70,.8)'); g.addColorStop(1, 'rgba(255,60,70,0)'); ctx.fillStyle = g; ctx.fillRect(-w * .3, ly - w * .4, w * .8, w * .8); } }
    ctx.restore();
  };
  PROP.starNote = (o = {}) => (ctx, w) => {
    const h = w * 1.05, lw = Math.max(2 * U, w * .04), t = o.t || 0;
    ctx.save(); ctx.translate(0, -h * .5);
    ctx.rotate(Math.sin(t * 2.2) * .05);
    const g = ctx.createRadialGradient(0, 0, w * .1, 0, 0, w * 1.2); g.addColorStop(0, 'rgba(255,230,120,.75)'); g.addColorStop(1, 'rgba(255,230,120,0)'); ctx.fillStyle = g; ctx.fillRect(-w * 1.2, -w * 1.2, w * 2.4, w * 2.4);
    const star = (r) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .52 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); };
    star(w * .62); const sg = ctx.createLinearGradient(0, -w * .6, 0, w * .6); sg.addColorStop(0, '#FFE88A'); sg.addColorStop(1, '#F2A51E'); ctx.fillStyle = sg; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
    star(w * .5); ctx.setLineDash([w * .05, w * .04]); ctx.lineWidth = lw * .6; ctx.strokeStyle = '#B8650A'; ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ellipse(ctx, -w * .16, -w * .26, w * .08, w * .05, -.5); ctx.fill();
    if (o.text) { const lines = String(o.text).split('\n'); lines.forEach((s, i) => text(ctx, s, 0, (i - (lines.length - 1) / 2) * w * .17 + w * .04, w * .15, '#7A2E0E', null, 0, TITLE, 400, 'center')); }
    ctx.restore();
  };
  PROP.tongs = (o = {}) => (ctx, w) => {
    const lw = Math.max(2 * U, w * .05);
    ctx.save(); ctx.rotate(-.35);
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * w * .12, -w * .9); ctx.lineTo(s * w * .2, -w * 1.05); ctx.lineWidth = lw * 2.2; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineWidth = lw * 1.2; ctx.strokeStyle = '#C9D2DE'; ctx.stroke(); }
    rrect(ctx, -w * .12, -w * .12, w * .24, w * .3, w * .06); fillStroke(ctx, '#FF5E7E', lw);
    const eg = typeof o.egg === 'function' ? o.egg : (o.eggOpts ? (c2, w2) => PROP.egg(Object.assign({ t: o.t }, o.eggOpts))(c2, w2) : null);
    if (eg) { ctx.save(); ctx.translate(0, -w * .85); ctx.rotate(.35); eg(ctx, w * .5); ctx.restore(); }
    ctx.restore();
  };
})();
