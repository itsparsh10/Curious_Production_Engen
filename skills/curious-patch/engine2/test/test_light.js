// Tests for web/light.js. Own simple backdrops (no sets module): a room, an outdoor street, a glossy hall, a stage.
// Look tests use t as the grade strength k: @0 = before, @1 = after.
const _tl_LONG = FORMAT === 'long';
const _tl_YB = FLOOR - H * (_tl_LONG ? .13 : .1);                   // where the back wall meets the floor
const _tl_X = f => CX + f * (_tl_LONG ? 340 : 280) * U;
const _tl_CAST = [['mom', -1, 'hips', 'happy'], ['pip', 0, 'wave', 'grin'], ['mina', 1, 'cheer', 'laugh']];
function _tl_box(ctx, x, y, w, h, col, r = 10 * U, lw = 5 * U) { panel(ctx, x, y, w, h, col, { r, lw }); }
// ---------- backdrops (drawn in the current transform, world = screen at CAM.base) ----------
function _tl_room(ctx, o = {}) {
  const yb = _tl_YB;
  let g = ctx.createLinearGradient(0, 0, 0, yb); g.addColorStop(0, lighten(PAL.wallWarm, .25)); g.addColorStop(1, darken(PAL.wallWarm, .04));
  ctx.fillStyle = g; ctx.fillRect(-W, -H, W * 3, yb + H);
  ctx.fillStyle = rgba('#FFFFFF', .22); for (let x = -W; x < W * 2; x += 90 * U) ctx.fillRect(x, -H, 34 * U, yb + H);
  g = ctx.createLinearGradient(0, yb, 0, H * 1.5); g.addColorStop(0, lighten(PAL.wood, .25)); g.addColorStop(1, PAL.wood);
  ctx.fillStyle = g; ctx.fillRect(-W, yb, W * 3, H * 2);
  ctx.strokeStyle = rgba(PAL.woodD, .35); ctx.lineWidth = 3 * U;
  for (let i = 1; i < 7; i++) { const y = yb + (H - yb) * Math.pow(i / 7, 1.4); seg(ctx, -W, y, W * 2, y, 3 * U, rgba(PAL.woodD, .3)); }
  _tl_box(ctx, -W, yb - 26 * U, W * 3, 30 * U, PAL.cream, 4 * U);
  // window with sky
  const wx = _tl_LONG ? W * .07 : W * .07, wy = _tl_LONG ? H * .1 : H * .17, ww = _tl_LONG ? W * .24 : W * .4, wh = _tl_LONG ? H * .42 : H * .25;
  const sky = o.sky || [PAL.skyTop, PAL.sky];
  g = ctx.createLinearGradient(0, wy, 0, wy + wh); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
  rrect(ctx, wx, wy, ww, wh, 8 * U); ctx.fillStyle = g; ctx.fill();
  ctx.save(); rrect(ctx, wx, wy, ww, wh, 8 * U); ctx.clip();
  if (o.moon) { circle(ctx, wx + ww * .7, wy + wh * .3, 34 * U); fillStroke(ctx, '#FFF4C8', 4 * U); }
  else { ctx.fillStyle = '#FFFFFF'; for (const [cx, cy, r] of [[.3, .35, 40], [.42, .3, 52], [.55, .36, 38]]) { circle(ctx, wx + ww * cx, wy + wh * cy, r * U); ctx.fill(); } }
  ctx.restore();
  rrect(ctx, wx, wy, ww, wh, 8 * U); fillStroke(ctx, null, 12 * U, PAL.cream); rrect(ctx, wx - 6 * U, wy - 6 * U, ww + 12 * U, wh + 12 * U, 10 * U); fillStroke(ctx, null, 5 * U);
  seg(ctx, wx + ww / 2, wy, wx + ww / 2, wy + wh, 9 * U, PAL.cream); seg(ctx, wx, wy + wh / 2, wx + ww, wy + wh / 2, 9 * U, PAL.cream);
  for (const s of [-1, 1]) { const cx = s < 0 ? wx - 30 * U : wx + ww - 10 * U; _tl_box(ctx, cx, wy - 30 * U, 40 * U, wh + 70 * U, PAL.coral, 16 * U); }
  // picture frame
  const px = _tl_LONG ? W * .62 : W * .58, py = _tl_LONG ? H * .14 : H * .2, pw = _tl_LONG ? W * .12 : W * .26, ph = pw * .75;
  _tl_box(ctx, px, py, pw, ph, PAL.wood, 6 * U); _tl_box(ctx, px + 14 * U, py + 14 * U, pw - 28 * U, ph - 28 * U, PAL.wallMint, 4 * U, 3 * U);
  circle(ctx, px + pw * .7, py + ph * .4, ph * .12); fillStroke(ctx, PAL.sun, 3 * U);
  // floor lamp on the right
  const lx = _tl_LONG ? W * .88 : W * .86, ly = _tl_LONG ? H * .3 : H * .42;
  seg(ctx, lx, ly, lx, yb + 30 * U, 9 * U, INK); seg(ctx, lx, ly, lx, yb + 30 * U, 4 * U, PAL.steel);
  ellipse(ctx, lx, yb + 34 * U, 50 * U, 12 * U); fillStroke(ctx, PAL.steel, 4 * U);
  pathPts(ctx, [[lx - 55 * U, ly + 10 * U], [lx + 55 * U, ly + 10 * U], [lx + 34 * U, ly - 80 * U], [lx - 34 * U, ly - 80 * U]]);
  fillStroke(ctx, '#FFE7A0', 5 * U);
  // rug
  ellipse(ctx, CX, FLOOR + 14 * U, W * (_tl_LONG ? .34 : .44), 44 * U); fillStroke(ctx, lighten(PAL.rug, .25), 5 * U);
  return { lamp: [lx, ly - 20 * U], window: [wx, wy, ww, wh] };
}
function _tl_outdoor(ctx, o = {}) {
  const yb = _tl_YB;
  let g = ctx.createLinearGradient(0, 0, 0, yb); g.addColorStop(0, PAL.skyTop); g.addColorStop(1, lighten(PAL.sky, .3));
  ctx.fillStyle = g; ctx.fillRect(-W, -H, W * 3, yb + H);
  circle(ctx, W * .8, H * .13, 60 * U); fillStroke(ctx, PAL.sun, 5 * U);
  ctx.fillStyle = '#FFFFFF'; for (const [cx, cy, r] of [[.18, .12, 50], [.27, .1, 64], [.36, .13, 44], [.6, .22, 40], [.67, .2, 52]]) { circle(ctx, W * cx, H * cy, r * U); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(-W, yb); for (let x = -W; x <= W * 2; x += 40 * U) ctx.lineTo(x, yb - 90 * U - 50 * U * Math.sin(x / (W * .25))); ctx.lineTo(W * 2, yb); ctx.closePath();
  fillStroke(ctx, lighten(PAL.grass, .4), 5 * U);
  // house
  const hx = _tl_LONG ? W * .1 : W * .04, hw = _tl_LONG ? W * .26 : W * .5, hy = yb - (_tl_LONG ? H * .38 : H * .2);
  _tl_box(ctx, hx, hy, hw, yb - hy + 10 * U, PAL.wallPink, 6 * U);
  pathPts(ctx, [[hx - 24 * U, hy + 6 * U], [hx + hw / 2, hy - hw * .32], [hx + hw + 24 * U, hy + 6 * U]]); fillStroke(ctx, lighten(PAL.coral, .2), 5 * U);
  _tl_box(ctx, hx + hw * .12, hy + (yb - hy) * .2, hw * .28, (yb - hy) * .3, PAL.sky, 6 * U);
  _tl_box(ctx, hx + hw * .58, hy + (yb - hy) * .38, hw * .24, (yb - hy) * .62, PAL.wood, 6 * U);
  // tree
  const tx = _tl_LONG ? W * .82 : W * .84;
  _tl_box(ctx, tx - 18 * U, yb - 220 * U, 36 * U, 230 * U, PAL.wood, 8 * U);
  for (const [dx, dy, r] of [[0, -300, 110], [-80, -230, 80], [80, -230, 84]]) { circle(ctx, tx + dx * U, yb + dy * U, r * U); fillStroke(ctx, lighten(PAL.grassD, .2), 5 * U); }
  g = ctx.createLinearGradient(0, yb, 0, H); g.addColorStop(0, lighten(PAL.grass, .15)); g.addColorStop(1, PAL.grassD);
  ctx.fillStyle = g; ctx.fillRect(-W, yb, W * 3, H * 2);
  pathPts(ctx, [[CX - 60 * U, yb], [CX + 60 * U, yb], [CX + W * .45, H * 1.2], [CX - W * .45, H * 1.2]]); fillStroke(ctx, lighten(PAL.dirt, .45), 0);
}
function _tl_hall(ctx) {
  const yb = _tl_YB;
  let g = ctx.createLinearGradient(0, 0, 0, yb); g.addColorStop(0, lighten(PAL.wallBlue, .2)); g.addColorStop(1, PAL.wallBlue);
  ctx.fillStyle = g; ctx.fillRect(-W, -H, W * 3, yb + H);
  const lw = 120 * U, n = Math.ceil(W / lw) + 1, top = yb - (_tl_LONG ? H * .5 : H * .3);
  for (let i = -1; i < n; i++) {
    const x = i * lw + 10 * U;
    _tl_box(ctx, x, top, lw - 14 * U, yb - top, i % 2 ? lighten(PAL.teal, .35) : lighten(PAL.teal, .45), 8 * U);
    for (let j = 0; j < 3; j++) seg(ctx, x + 22 * U, top + 30 * U + j * 14 * U, x + lw - 36 * U, top + 30 * U + j * 14 * U, 4 * U, rgba(INK, .5));
    seg(ctx, x + lw - 34 * U, top + (yb - top) * .5, x + lw - 34 * U, top + (yb - top) * .6, 6 * U, INK);
  }
  g = ctx.createLinearGradient(0, yb, 0, H); g.addColorStop(0, '#E9EEF6'); g.addColorStop(1, '#C9D2E2');
  ctx.fillStyle = g; ctx.fillRect(-W, yb, W * 3, H * 2);
  for (let i = -8; i <= 8; i++) seg(ctx, CX + i * 60 * U, yb, CX + i * 260 * U, H * 1.1, 3 * U, rgba('#9AA6BE', .6));
  for (let i = 1; i < 6; i++) { const y = yb + (H - yb) * Math.pow(i / 6, 1.5); seg(ctx, -W, y, W * 2, y, 3 * U, rgba('#9AA6BE', .6)); }
  // soft window glints on the gloss
  ctx.fillStyle = rgba('#FFFFFF', .5); for (const x of [.2, .62]) { pathPts(ctx, [[W * x, yb + 10 * U], [W * x + 70 * U, yb + 10 * U], [W * x + 130 * U, H], [W * x + 20 * U, H]]); ctx.fill(); }
}
function _tl_stage(ctx) {
  const yb = _tl_YB;
  let g = ctx.createLinearGradient(0, 0, 0, yb); g.addColorStop(0, '#B4587A'); g.addColorStop(1, '#D9829E');
  ctx.fillStyle = g; ctx.fillRect(-W, -H, W * 3, yb + H);
  for (let x = -W; x < W * 2; x += 70 * U) seg(ctx, x, -H, x, yb, 10 * U, rgba('#7A2A4A', .35));
  g = ctx.createLinearGradient(0, yb, 0, H); g.addColorStop(0, lighten(PAL.wood, .2)); g.addColorStop(1, PAL.woodD);
  ctx.fillStyle = g; ctx.fillRect(-W, yb, W * 3, H * 2);
  _tl_box(ctx, -W, yb - 12 * U, W * 3, 22 * U, PAL.gold, 4 * U);
}
// TV on a stand (screen rect in world px) and a phone held by a character
function _tl_tv(ctx, x, y, w, h, t) {
  _tl_box(ctx, x + w * .3, y + h, w * .4, 70 * U, PAL.woodD, 6 * U);
  _tl_box(ctx, x - 14 * U, y - 14 * U, w + 28 * U, h + 28 * U, '#3A3448', 14 * U);
  const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#9FF2FF'); g.addColorStop(1, '#4FA2FF');
  rrect(ctx, x, y, w, h, 6 * U); ctx.fillStyle = g; ctx.fill();
  ctx.save(); rrect(ctx, x, y, w, h, 6 * U); ctx.clip();
  _tl_box(ctx, x + w * .1, y + h * .55, w * .35, h * .14, '#6BFF8B', 4 * U, 3 * U); _tl_box(ctx, x + w * .55, y + h * .35, w * .3, h * .14, '#FFE36B', 4 * U, 3 * U);
  circle(ctx, x + w * (.3 + .4 * pingpong(t, 1)), y + h * .4, h * .08); fillStroke(ctx, '#FF5E7E', 3 * U);
  ctx.restore();
}
function _tl_phone(ctx, x, y, w, h, col = ['#B5FFF4', '#59D6FF']) {
  rrect(ctx, x - 6 * U, y - 6 * U, w + 12 * U, h + 12 * U, 12 * U); fillStroke(ctx, '#2E2A3A', 4 * U);
  const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
  rrect(ctx, x, y, w, h, 8 * U); ctx.fillStyle = g; ctx.fill();
}
// ---------- cast ----------
function _tl_cast(ctx, t, list = _tl_CAST, o = {}) {
  for (const [id, f] of list) if (o.contact !== false) LIGHT.contact(ctx, _tl_X(f), FLOOR, CP.halfWidth(id, S0, 'idle') * 2.2, 1);
  for (const [id, f, pose, face] of list) CP.draw(ctx, { id, x: _tl_X(f), y: FLOOR, s: S0, pose, face, t });
}
const _tl_scene = (ctx, t, bg = _tl_room, o) => { const cam = CAM.base(); applyCam(ctx, cam, 1); const r = bg(ctx, o || {}); _tl_cast(ctx, t); return r; };
// close-up camera on a character standing at _tl_X(f)
const _tl_cu = (ctx, id = 'pip', f = 0, z = 2.1) => {
  const hy = FLOOR - CP.headOffset(id, S0);
  const cam = CAM.base({ x: _tl_X(f), y: hy + S0 * (_tl_LONG ? .55 : 1.1), z }); applyCam(ctx, cam, 1); return cam;
};
const _tl_label = (ctx, s) => { SCREEN(ctx); text(ctx, s, CX, 60 * U, 40 * U, '#fff', INK, 9 * U, UIF, 700); };

// ---------- looks: before (@0) / after (@1) ----------
for (const look of ['morning', 'afternoon', 'evening', 'night', 'warm', 'danger', 'sad', 'mystery', 'hype'])
  TEST('light.look.' + look, (ctx, k) => {
    _tl_scene(ctx, 0); LIGHT.grade(ctx, look, k, { t: .3 }); _tl_label(ctx, `${look} k=${k}`);
  }, { times: [0, 1] });
TEST('light.look.outdoor', (ctx, i) => {
  const look = ['morning', 'afternoon', 'evening', 'night'][i];
  _tl_scene(ctx, 0, _tl_outdoor); LIGHT.grade(ctx, look, 1); _tl_label(ctx, 'outdoor ' + look);
}, { times: [0, 1, 2, 3] });
TEST('light.gradeMix', (ctx, i) => {
  const [a, b] = [['evening', 'night'], ['afternoon', 'danger'], ['warm', 'sad']][i];
  _tl_scene(ctx, 0); LIGHT.gradeMix(ctx, a, b, .5); _tl_label(ctx, `${a}>${b} .5`);
}, { times: [0, 1, 2] });
TEST('light.dayCycle', (ctx, k) => { _tl_scene(ctx, 0, _tl_outdoor); LIGHT.dayCycle(ctx, k); _tl_label(ctx, 'dayCycle ' + k); }, { times: [0, .33, .5, .67, .85, 1] });
TEST('light.vignette', (ctx, k) => { _tl_scene(ctx, 0); LIGHT.vignette(ctx, k); _tl_label(ctx, 'vignette ' + k); }, { times: [.4, .8] });
// night done the two-pass way (S5 / L5 look): grade the set hard, then the cast, then a light unifying grade
TEST('light.night.twoPass', (ctx, t) => {
  const cam = CAM.base(); applyCam(ctx, cam, 1); _tl_room(ctx, { moon: true, sky: ['#1A1C4A', '#3A3A7A'] });
  LIGHT.backdrop(ctx, 1, { dim: .25, desat: .1, blur: 0, look: 'night' }); applyCam(ctx, cam, 1);
  _tl_cast(ctx, t); LIGHT.grade(ctx, 'night', .4); _tl_label(ctx, 'night two-pass');
}, { times: [0] });

// ---------- screen glow at night ----------
TEST('light.screenGlow.phone', (ctx, t) => {
  _tl_cu(ctx, 'pip', 0, 2.2); _tl_room(ctx, { moon: true, sky: ['#1A1C4A', '#3A3A7A'] });
  LIGHT.backdrop(ctx, 1, { dim: .45, desat: .1, blur: 0, look: 'night' }); _tl_cu(ctx, 'pip', 0, 2.2);
  CP.draw(ctx, { id: 'pip', x: _tl_X(0), y: FLOOR, s: S0, pose: 'cross', face: 'starry', t });
  const hy = FLOOR - CP.headOffset('pip', S0), px = _tl_X(0) - 30 * U, py = hy + S0 * .72, pw = 60 * U, ph = 100 * U;
  LIGHT.grade(ctx, 'night', .5);
  _tl_phone(ctx, px, py, pw, ph);
  LIGHT.screenGlow(ctx, px, py, pw, ph, '#8FF5E6', 1, t, { face: [_tl_X(0), hy + S0 * .1, S0 * .75] });
  _tl_label(ctx, 'screenGlow phone t=' + t);
}, { times: [0, .8] });
TEST('light.screenGlow.tv', (ctx, t) => {
  const cam = CAM.base(); applyCam(ctx, cam, 1); _tl_room(ctx, { moon: true, sky: ['#1A1C4A', '#3A3A7A'] });
  const tx = _tl_LONG ? W * .05 : W * .04, tw = _tl_LONG ? 360 * U : 300 * U, th = tw * .58, ty = _tl_YB - th - 70 * U;
  _tl_cast(ctx, t, [['dad', .3, 'idle', 'shock'], ['pip', 1.15, 'idle', 'grin']]);
  LIGHT.grade(ctx, 'night', 1);
  applyCam(ctx, cam, 1); _tl_tv(ctx, tx, ty, tw, th, t);
  LIGHT.screenGlow(ctx, tx, ty, tw, th, '#8FD8FF', 1, t, { dir: 0, reach: tw * 2.6 });
  _tl_label(ctx, 'screenGlow tv night');
}, { times: [0, 1.3] });

// ---------- light sources ----------
TEST('light.pool', (ctx, t) => {
  const r = _tl_scene(ctx, t); LIGHT.grade(ctx, 'night', 1);
  const fl = LIGHT.flicker(t, { kind: 'lamp' });
  LIGHT.pool(ctx, r.lamp[0], r.lamp[1], 260 * U, '#FFD98A', fl);
  LIGHT.pool(ctx, r.lamp[0] - 60 * U, FLOOR + 10 * U, 320 * U, '#FFD98A', .8 * fl, { sy: .3 });
  const [wx, wy, ww, wh] = r.window; LIGHT.pool(ctx, wx + ww * .9, FLOOR + 30 * U, ww * .9, '#BFD0FF', .7, { sy: .25 });
  _tl_label(ctx, 'pool: lamp + window patch');
}, { times: [0] });
TEST('light.spot', (ctx, t) => {
  const cam = CAM.base(); applyCam(ctx, cam, 1); _tl_stage(ctx); _tl_cast(ctx, t);
  LIGHT.grade(ctx, 'mystery', .6); applyCam(ctx, cam, 1);
  LIGHT.spot(ctx, _tl_X(0), -20 * U, Math.PI / 2, .2, FLOOR + 20 * U, '#FFF1C8', 1, { dark: .6 });
  LIGHT.spot(ctx, _tl_X(-1.6), -20 * U, Math.PI / 2 - .3, .14, FLOOR * 1.02, '#9FD8FF', .7, { dark: 0 });
  _tl_label(ctx, 'spot');
}, { times: [0] });
TEST('light.godRays', (ctx, t) => {
  const r = _tl_scene(ctx, 0); LIGHT.grade(ctx, 'morning', 1);
  const [wx, wy, ww, wh] = r.window; LIGHT.godRays(ctx, wx + ww * .5, wy + wh * .4, t, { angle: Math.PI * .5 - .35, spread: .32, k: .55 });
  _tl_label(ctx, 'godRays t=' + t);
}, { times: [0, 3] });

// ---------- shadows ----------
TEST('light.contact', (ctx, t) => {
  _tl_cu(ctx, 'pip', 0, 1.7); _tl_room(ctx);
  for (const [id, f, pose, face] of _tl_CAST) {
    if (f < 0) LIGHT.contact(ctx, _tl_X(f), FLOOR, CP.halfWidth(id, S0, 'idle') * 2.2, 1);
    if (f === 0) LIGHT.castShadow(ctx, c => CP.draw(c, { id, x: _tl_X(f), y: FLOOR, s: S0, pose, face, t }), { x: _tl_X(f), y: FLOOR, dir: .8 });
    if (f > 0) LIGHT.castShadow(ctx, c => CP.draw(c, { id, x: _tl_X(f), y: FLOOR, s: S0, pose, face, t }), { x: _tl_X(f), y: FLOOR, dir: -.5, len: -.25, alpha: .28 });
    if (f >= 0) LIGHT.contact(ctx, _tl_X(f), FLOOR, CP.halfWidth(id, S0, 'idle') * 2.2, 1);
    CP.draw(ctx, { id, x: _tl_X(f), y: FLOOR, s: S0, pose, face, t });
  }
  _tl_label(ctx, 'contact / castShadow');
}, { times: [0] });

// ---------- character light ----------
TEST('light.rim', (ctx, i) => {
  const cam = _tl_cu(ctx, 'pip', 0, 1.9); _tl_room(ctx, { moon: true, sky: ['#1A1C4A', '#3A3A7A'] });
  LIGHT.backdrop(ctx, 1, { dim: .3, desat: .1, blur: 0, look: i ? 'danger' : 'night' }); applyCam(ctx, cam, 1);
  for (const [id, f, pose, face] of _tl_CAST) {
    const fn = c => CP.draw(c, { id, x: _tl_X(f), y: FLOOR, s: S0, pose, face });
    LIGHT.rim(ctx, fn, Object.assign({ x: _tl_X(f), y: FLOOR }, i ? { col: '#FF7A50', dir: -.6, width: S0 * .075 } : { col: '#BFE4FF', dir: -2.4 }));
  }
  LIGHT.grade(ctx, i ? 'danger' : 'night', .35);
  _tl_label(ctx, i ? 'rim red, from right' : 'rim moonlight, from left');
}, { times: [0, 1] });
TEST('light.halo', (ctx, t) => {
  const cam = _tl_cu(ctx, 'pip', 0, 1.6); _tl_room(ctx); _tl_cast(ctx, t, _tl_CAST.filter(c => c[1] !== 0));
  LIGHT.backdrop(ctx, 1, { dim: .3, desat: .45, blur: 6 }); applyCam(ctx, cam, 1);
  LIGHT.contact(ctx, _tl_X(0), FLOOR, CP.halfWidth('pip', S0, 'idle') * 2.2, 1);
  LIGHT.halo(ctx, c => CP.draw(c, { id: 'pip', x: _tl_X(0), y: FLOOR, s: S0, pose: 'cheer', face: 'starry', t }), { col: '#FFD94A', x: _tl_X(0), y: FLOOR });
  LIGHT.grade(ctx, 'hype', .5);
  _tl_label(ctx, 'backdrop + halo');
}, { times: [0] });
TEST('light.backdrop', (ctx, k) => {
  const cam = CAM.base(); applyCam(ctx, cam, 1); _tl_room(ctx); _tl_cast(ctx, 0, _tl_CAST.filter(c => c[1] !== 0));
  LIGHT.backdrop(ctx, k); applyCam(ctx, cam, 1);
  CP.draw(ctx, { id: 'pip', x: _tl_X(0), y: FLOOR, s: S0, pose: 'point', face: 'grin' });
  _tl_label(ctx, 'backdrop k=' + k);
}, { times: [0, 1] });
TEST('light.reflect.hall', (ctx, t) => {
  const cam = CAM.base({ y: CY + H * .05, z: 1.15 }); applyCam(ctx, cam, 1); _tl_hall(ctx);
  for (const [id, f, pose, face] of _tl_CAST) {
    const fn = c => CP.draw(c, { id, x: _tl_X(f), y: FLOOR, s: S0, pose, face, t });
    LIGHT.reflect(ctx, fn, FLOOR, { x: _tl_X(f) }); LIGHT.contact(ctx, _tl_X(f), FLOOR, CP.halfWidth(id, S0, 'idle') * 2.2, .8); fn(ctx);
  }
  _tl_label(ctx, 'reflect glossy hall');
}, { times: [0] });
TEST('light.reflect.water', (ctx, t) => {
  const cam = CAM.base(); applyCam(ctx, cam, 1); _tl_outdoor(ctx);
  let g = ctx.createLinearGradient(0, FLOOR, 0, H); g.addColorStop(0, '#7FD0F0'); g.addColorStop(1, '#3E8FD0'); ctx.fillStyle = g; ctx.fillRect(-W, FLOOR, W * 3, H);
  for (const [id, f, pose, face] of _tl_CAST) {
    const fn = c => CP.draw(c, { id, x: _tl_X(f), y: FLOOR, s: S0, pose, face, t });
    LIGHT.reflect(ctx, fn, FLOOR, { x: _tl_X(f), ripple: 6, t, alpha: .45, tint: '#5AB0E0', tintK: .35, blur: 2 }); fn(ctx);
  }
  LIGHT.grade(ctx, 'evening', 1);
  _tl_label(ctx, 'reflect water evening t=' + t);
}, { times: [0, .5] });

// ---------- time helpers ----------
TEST('light.flicker', (ctx) => {
  ctx.fillStyle = '#20202A'; ctx.fillRect(0, 0, W, H);
  const kinds = ['lamp', 'candle', 'fire', 'tv', 'neon', 'alarm'], cols = [PAL.sun, PAL.tang, PAL.lava, PAL.aqua, PAL.magenta, PAL.berry];
  kinds.forEach((kind, j) => {
    const y0 = H * (.12 + j * .14);
    text(ctx, kind, 30 * U, y0 - 50 * U, 34 * U, '#fff', INK, 0, UIF, 700, 'left');
    seg(ctx, 0, y0, W, y0, 2 * U, '#55556A');
    ctx.beginPath(); for (let i = 0; i <= 300; i++) { const t = i / 300 * 4, v = LIGHT.flicker(t, { kind }); const x = i / 300 * W, y = y0 - (v - 1) * 160 * U; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.lineWidth = 4 * U; ctx.strokeStyle = cols[j]; ctx.stroke();
  });
  _tl_label(ctx, 'flicker 0..4 s');
}, { times: [0] });
TEST('light.lightning', (ctx, t) => {
  _tl_scene(ctx, 0, _tl_outdoor); LIGHT.grade(ctx, 'mystery', 1); LIGHT.lightning(ctx, t, 0); _tl_label(ctx, 'lightning t=' + t);
}, { times: [0, .13, .4, .8] });
TEST('light.colorPulse', (ctx, t) => { _tl_scene(ctx, 0); LIGHT.colorPulse(ctx, t, '#FF2A3A', 1.5); _tl_label(ctx, 'colorPulse t=' + t); }, { times: [0, .33] });
TEST('light.danger.pulse', (ctx, t) => { _tl_scene(ctx, 0); LIGHT.grade(ctx, 'danger', 1, { t }); _tl_label(ctx, 'danger pulse t=' + t); }, { times: [.15, .45] });
for (const mood of ['happy', 'sad', 'scared', 'angry', 'love', 'shock', 'triumph'])
  TEST('light.emotion.' + mood, (ctx, t) => {
    _tl_cu(ctx, 'pip', 0, 1.5); _tl_room(ctx); _tl_cast(ctx, 0, _tl_CAST.map(c => c[1] === 0 ? ['pip', 0, mood === 'triumph' ? 'cheer' : 'idle', { happy: 'laugh', sad: 'sad', scared: 'worried', angry: 'angry', love: 'love', shock: 'shock', triumph: 'starry' }[mood]] : c));
    LIGHT.emotion(ctx, mood, 1, { t }); _tl_label(ctx, 'emotion ' + mood);
  }, { times: [.2] });

// ---------- performance: every pass on a fresh full-size canvas (GPU path), ms per call ----------
TEST('light.perf', (ctx) => {
  const rows = [];
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const px = cv.getContext('2d');
  // flush the GPU queue by sampling the canvas into a 1x1 canvas (the big canvas itself is never read back,
  // so it stays on the GPU path). Cost of a pass = median over n calls of (pass + flush) - flush alone.
  const tiny = document.createElement('canvas'); tiny.width = tiny.height = 1; const tx = tiny.getContext('2d', { willReadFrequently: true });
  const flush = () => { tx.drawImage(cv, 0, 0, 1, 1); tx.getImageData(0, 0, 1, 1); };
  const med = (fn, n) => { const ts = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); fn(px); flush(); ts.push(performance.now() - t0); } ts.sort((a, b) => a - b); return ts[n >> 1]; };
  SCREEN(px); _tl_scene(px, 0); flush();
  const base = med(() => {}, 9);
  const time = (name, fn, n = 9) => {
    SCREEN(px); _tl_scene(px, 0); fn(px); flush(); const ms = med(fn, n) - base; rows.push([name, ms]); console.log('perf', name, ms.toFixed(2), 'ms');
  };
  rows.push(['flush (base)', base]); console.log('perf base', base.toFixed(2));
  if (typeof _l_key !== 'undefined') {
    time('op key', x => _l_rel(_l_key(x, '#5060C0', .1)));
    time('op filter sat', x => _l_self(x, 'saturate(1.1)'));
    time('op filter 3', x => _l_self(x, 'brightness(.9) contrast(1.1) saturate(1.1)'));
    time('op multiply', x => _l_fill(x, 'multiply', '#F0E0D0'));
    time('op screen', x => _l_fill(x, 'screen', '#100820'));
    time('op color', x => _l_fill(x, 'color', '#5060C0', .5));
    time('op softlight grad', x => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8090E0'); g.addColorStop(1, '#504080'); _l_fill(x, 'soft-light', g, .4); });
    time('op bloom', x => _l_bloom(x, .2, .75, 26));
  }
  for (const look of ['afternoon', 'morning', 'evening', 'night', 'warm', 'danger', 'sad', 'mystery', 'hype']) time('grade ' + look, x => LIGHT.grade(x, look, 1, { t: .2 }));
  time('gradeMix eve>night', x => LIGHT.gradeMix(x, 'evening', 'night', .5));
  time('emotion love', x => LIGHT.emotion(x, 'love', 1));
  time('vignette', x => LIGHT.vignette(x, .5));
  time('backdrop blur', x => LIGHT.backdrop(x, 1));
  time('screenGlow', x => LIGHT.screenGlow(x, CX, CY, 80 * U, 120 * U, '#8FF5E6', 1, .3));
  time('pool', x => LIGHT.pool(x, CX, CY, 300 * U, '#FFD98A', 1));
  time('spot', x => LIGHT.spot(x, CX, 0, Math.PI / 2, .2, FLOOR, '#FFF1C8', 1));
  time('godRays', x => LIGHT.godRays(x, CX, 0, .5));
  time('contact', x => LIGHT.contact(x, CX, FLOOR, 200 * U, 1));
  const fn = c => CP.draw(c, { id: 'pip', x: CX, y: FLOOR, s: S0, pose: 'wave', face: 'grin' });
  time('CP.draw (ref)', x => fn(x));
  time('castShadow', x => LIGHT.castShadow(x, fn, { x: CX, y: FLOOR }));
  time('rim full-frame', x => LIGHT.rim(x, fn, {}));
  time('rim', x => LIGHT.rim(x, fn, { x: CX, y: FLOOR }));
  time('halo', x => LIGHT.halo(x, fn, { x: CX, y: FLOOR }));
  time('reflect', x => LIGHT.reflect(x, fn, FLOOR, { x: CX }));
  time('lightning', x => LIGHT.lightning(x, .05, 0));
  time('colorPulse', x => LIGHT.colorPulse(x, .3, '#FF2A3A', 1.5));
  SCREEN(ctx); ctx.fillStyle = '#1b1b22'; ctx.fillRect(0, 0, W, H);
  rows.forEach(([n, ms], i) => text(ctx, `${n}: ${ms.toFixed(2)} ms`, 40 * U, 120 * U + i * 50 * U, 34 * U, i && ms > 10 ? '#FF7A7A' : '#E8F0FF', INK, 0, UIF, 600, 'left'));
}, { times: [0] });
// the chroma key used by the tinting looks: magenta = gets the full tint, black = protected (saturated cast colours)
TEST('light.key', (ctx) => {
  _tl_scene(ctx, 0); const k = _l_key(ctx, '#FF00FF', 0);
  SCREEN(ctx); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.drawImage(k.c, 0, 0, W, H); _l_rel(k); _tl_label(ctx, 'chroma key');
}, { times: [0] });
// ---------- the cast under a grade: @0 = the old full-frame grade (castLight 'graded'), @1 = set graded, cast lit mildly ----------
// needs real sets + SCENE: load the modules the light filter does not (parser-time script tags)
(function () {
  const have = new Set([...document.scripts].map(s => (s.getAttribute('src') || '').split('/').pop()));
  for (const m of ['sets_base.js', 'sets_home.js', 'sets_world.js', 'fx.js', 'ui.js', 'recipes.js', 'direct.js', 'stage.js'])
    if (!have.has(m)) document.write(`<script src="../web/${m}"><\/script>`);
})();
const _tl_GRADED = [
  ['lava', 'danger .7', () => { const LV = SPOTS('lava'); return { set: 'lava', setO: { level: .62 }, light: { look: 'danger', k: .7 }, actors: [ACT.make('pip', { x: LV.high1[0], y: LV.high1[1], face: 'shock', do: [[0, 'scared']] })], cam: { on: 'pip', size: 'MS' } }; }],
  ['bedroom', 'night + mystery', () => { const B = SPOTS('bedroom', { time: 'night' }); return { set: 'bedroom', setO: { time: 'night' }, light: { look: 'mystery', k: .8 }, actors: [ACT.make('mina', { x: B.center[0], y: B.center[1], face: 'smug', do: [[0, 'cross']] })], cam: { on: 'mina', size: 'MCU', angle: 'low' } }; }],
  ['livingRoom', 'danger .6 + mood angry', () => { const L = SPOTS('livingRoom'); return { set: 'livingRoom', light: { look: 'danger', k: .6 }, mood: 'angry', actors: [ACT.make('mom', { x: L.center[0] - 150 * U, y: L.center[1], face: 'angry', do: [[0, 'point', { dir: 1 }]] }), ACT.make('pip', { x: L.center[0] + 200 * U, y: L.center[1], face: 'shock', look: 'mom', do: [[0, 'scared']] })], cam: { on: ['mom', 'pip'], size: 'MS' } }; }],
];
for (const [name, label, mk] of _tl_GRADED)
  TEST('light.cast.' + name, (ctx, k) => {
    SCENE(ctx, .4, .4, Object.assign(mk(), { castLight: k ? 'mild' : 'graded', style: { push: false, float: false, settle: 0 } }));
    _tl_label(ctx, `${name}: ${label}  ${k ? 'AFTER (cast lit mildly)' : 'BEFORE (cast graded)'}`);
  }, { times: [0, 1] });
