// =====================================================================================
//  Patch Studio engine v2 · fx.js: motion graphics (FX.*) and screen transitions (TRANS.*)
//  Everything is a pure function of t. Particles are solved analytically from their spawn time,
//  seed and physics (p = p0 + v*age + .5*g*age^2 with linear drag); nothing is simulated step by step.
//  FX draw with the caller's current transform (world or screen space is the caller's choice).
//  TRANS[name](out, A, B, k, o) paints the whole output from two W x H canvases.
//
//  Timings measured frame by frame (30 fps) on the reference videos (.work/study/fx_ref/*.jpg):
//    pop-ins (coins, symbols, words) overshoot in 2-4 frames ............ S3 00:04.4, S4 00:02.7, S5 00:12.4
//    comic word: pops in 1-2 frames, holds 0.4-0.6 s, ghosts out in ~4 .. S2 00:22.55 BONK, S5 SPLAT, S6 SLAP
//    impact frame: full-frame red sunburst for 3 frames .................. L5 1:44.6
//    impact star + double ellipse shock rings ~0.5 s .................... L5 1:44.6, S2 00:22.5
//    white flash: 1 frame (rare) ........................................ S4 00:54.4
//    whip pan: 4-5 smeared frames, navy gap with white speed lines ....... S5 00:01.1, L3 1:52.8, S4 00:19.8
//    respawn poof: cloud covers in 1-2 frames, holds ~14, clears in 2-6 .. S1 00:31.7, S4 00:19.0
//    gold ring burst: sparkles first, ring expands and fades in ~15 frames S2 00:01.75
//    reward "+$10": pops in 2 frames, rises ~40 px over 0.6 s ............ S6 00:18.8, L6 2:14
//    coin pop: coin springs off the face in 1 frame, flips, ring + ticks . S4 00:02.7
//    respawn beam: beam 3 frames in, avatar fades in over ~0.25 s, 0.8 s . S6 00:08.6, L5 2:32
//    break-apart: ~6 blocks fly ~0.4 s, tumble, land; ring at the break . S1 00:07.7, S7 00:06.6
//    fire: flat tongues grow in 2 frames, re-shaped every 2-3 frames ..... S6 00:24.1 (12 Hz flicker)
//    ice floor spreads in ~6 frames with shards and flakes ............... S6 00:48.1
//    stamp: lands from 3x in 5 frames ................................... S8 00:11.87
//    rewind montage: 3 frames per shot, darkens over 3 frames first ...... S1 00:57.3, L3 9:32.6
//    hearts: staggered by ~2 frames, drift up 20-40 px over ~1.2 s ....... L1 0:06.0
// =====================================================================================
var FX = window.FX = window.FX || {};
var TRANS = window.TRANS = window.TRANS || {};
var TRANS_DUR = window.TRANS_DUR = window.TRANS_DUR || {};
// FX.TIMING: the measured timings above in seconds (for shots, UI and comp.js to stay in sync)
FX.TIMING = {
  pop: 3 / 30, wordIn: 3 / 30, wordHold: .5, wordFade: 4 / 30, impactFrame: 3 / 30, impactStar: .5,
  flash: 3 / 30, whip: 5 / 30, poofIn: 2 / 30, poofHold: .45, poofOut: 6 / 30, ring: .5, reward: .9,
  beam: .8, shatter: 1.2, rewindShot: 3 / 30, fireFlicker: 12, iceSpread: 6 / 30, stamp: 5 / 30,
};
// ---------- private helpers ----------
// integer hash -> [0,1): one independent random number per (seed, particle, channel)
function _fx_h(seed, i, k) {
  let h = (Math.floor(seed * 7919) | 0) ^ Math.imul((i | 0) + 0x632be5ab, 0x27d4eb2d) ^ Math.imul((k | 0) + 0x9e37, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const _fx_rg = (v, r) => Array.isArray(v) ? v[0] + (v[1] - v[0]) * r : v;
// 1D motion with constant acceleration g and linear drag d (exact solution)
function _fx_mot(p, v, g, d, a) { if (d < 1e-4) return p + v * a + .5 * g * a * a; const e = (1 - Math.exp(-d * a)) / d; return p + v * e + g / d * (a - e); }
function _fx_vel(v, g, d, a) { if (d < 1e-4) return v + g * a; const x = Math.exp(-d * a); return v * x + g / d * (1 - x); }
function _fx_kfa(arr, k) { const f = clamp(k) * (arr.length - 1), i = Math.floor(f); return lerp(arr[i], arr[Math.min(i + 1, arr.length - 1)], f - i); }
const _fx_softInk = col => mixc(INK, col, .35);
const _FX_CONF = ['#FF3B5C', '#FFC62E', '#2F6BFF', '#22C46E', '#FF3DA5', '#8B4DFF', '#2ED3E6', '#FF8A1F'];
// pooled W x H scratch canvases (never hold t-dependent state between frames: cleared on every use)
const _fx_B = {};
function _fx_buf(name, w = W, h = H) {
  let c = _fx_B[name];
  if (!c) { c = _fx_B[name] = document.createElement('canvas'); c.width = w; c.height = h; }
  else if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none'; x.imageSmoothingEnabled = true;
  x.clearRect(0, 0, w, h);
  return c;
}
// draw fn into a scratch buffer using ctx's current transform
function _fx_render(name, ctx, fn) {
  const c = _fx_buf(name), x = c.getContext('2d');
  x.setTransform(ctx.getTransform()); x.save(); fn(x); x.restore(); x.setTransform(1, 0, 0, 1, 0, 0);
  return c;
}
// ---------- paths ----------
function _fx_starPath(ctx, x, y, R, r, n = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r : R; const px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
  ctx.closePath();
}
// 4-point twinkle star (the competitor's sparkle)
function _fx_sparkPath(ctx, x, y, R, rot = 0, pinch = .14) {
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = rot + i * Math.PI / 2, b = a + Math.PI / 4, a2 = a + Math.PI / 2;
    if (!i) ctx.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
    ctx.quadraticCurveTo(x + Math.cos(b) * R * pinch, y + Math.sin(b) * R * pinch, x + Math.cos(a2) * R, y + Math.sin(a2) * R);
  }
  ctx.closePath();
}
function _fx_heartPath(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y + r * .95);
  ctx.bezierCurveTo(x - r * 1.3, y + r * .05, x - r * 1.05, y - r * 1.1, x, y - r * .45);
  ctx.bezierCurveTo(x + r * 1.05, y - r * 1.1, x + r * 1.3, y + r * .05, x, y + r * .95);
  ctx.closePath();
}
// tear / sweat drop, tip up, round bottom centred at (x, y)
function _fx_dropPath(ctx, x, y, r) {
  ctx.beginPath(); ctx.moveTo(x, y - r * 1.75);
  ctx.bezierCurveTo(x + r * .45, y - r * 1.0, x + r, y - r * .45, x + r, y + r * .1);
  ctx.arc(x, y + r * .1, r, 0, Math.PI);
  ctx.bezierCurveTo(x - r, y - r * .45, x - r * .45, y - r * 1.0, x, y - r * 1.75);
  ctx.closePath();
}
// irregular comic starburst (impact stars, word tags)
function _fx_burstPath(ctx, x, y, rx, ry, n, seed, jag = .3, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + i * Math.PI / n + (_fx_h(seed, i, 1) - .5) * Math.PI / n * .5;
    const q = i % 2 ? 1 - jag * (.7 + .6 * _fx_h(seed, i, 2)) : 1 + .14 * (_fx_h(seed, i, 3) - .3);
    const px = x + Math.cos(a) * rx * q, py = y + Math.sin(a) * ry * q;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}
// flame tongue with its base centre at (bx, by)
function _fx_tongue(ctx, bx, by, h, b, lean) {
  ctx.moveTo(bx - b, by);
  ctx.bezierCurveTo(bx - b * 1.05, by - h * .42, bx - b * .3 + lean * .45, by - h * .72, bx + lean, by - h);
  ctx.bezierCurveTo(bx + b * .45 + lean * .4, by - h * .66, bx + b * 1.05, by - h * .38, bx + b, by);
  ctx.quadraticCurveTo(bx, by + b * .55, bx - b, by);
}
// a cloud cluster [[x, y, r], ...] with one outer outline, bottom shade and gloss
function _fx_cloud(ctx, P, col, o = {}) {
  const lw = o.lw ?? 5 * U, ink = o.ink ?? INK, sh = o.shade ?? mixc(col, '#B3ABCB', .42);
  if (lw > 0) { ctx.fillStyle = ink; ctx.beginPath(); for (const p of P) { ctx.moveTo(p[0] + p[2] + lw, p[1]); ctx.arc(p[0], p[1], p[2] + lw, 0, TAU); } ctx.fill(); }
  ctx.fillStyle = sh; ctx.beginPath(); for (const p of P) { ctx.moveTo(p[0] + p[2], p[1]); ctx.arc(p[0], p[1], p[2], 0, TAU); } ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); for (const p of P) { const r = p[2] * .86; ctx.moveTo(p[0] - p[2] * .07 + r, p[1] - p[2] * .13); ctx.arc(p[0] - p[2] * .07, p[1] - p[2] * .13, r, 0, TAU); } ctx.fill();
  if (o.gloss !== false) {
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath();
    for (const p of P) { if (p[2] < (o.glossMin ?? 0)) continue; ctx.moveTo(p[0] - p[2] * .2, p[1] - p[2] * .5); ctx.ellipse(p[0] - p[2] * .38, p[1] - p[2] * .5, p[2] * .2, p[2] * .11, -.6, 0, TAU); }
    ctx.fill();
  }
}
// ---------- icons (coins, gems, cash) ----------
function _fx_coin(ctx, x, y, r, flip = 1, hex = false) {
  const sx = Math.max(.1, Math.abs(flip)), lw = Math.max(2 * U, r * .13);
  const edge = r * .2 * (1 - sx) * (flip < 0 ? -1 : 1);
  const shape = (cx, rr) => {
    if (!hex) { ellipse(ctx, cx, 0, rr * sx, rr); return; }
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3, px = cx + Math.cos(a) * rr * sx, py = Math.sin(a) * rr; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.closePath();
  };
  ctx.save(); ctx.translate(x, y);
  if (sx < .97) { shape(edge, r); fillStroke(ctx, '#D98A0B', lw); }
  shape(0, r); fillStroke(ctx, '#FFC93C', lw);
  shape(0, r * .68); fillStroke(ctx, '#FFDB5C', lw * .55, '#D98A0B');
  if (sx > .3) { ctx.save(); ctx.scale(sx, 1); _fx_starPath(ctx, 0, r * .02, r * .36, r * .16); ctx.fillStyle = '#F0A417'; ctx.fill(); ctx.restore(); }
  ctx.save(); ctx.scale(sx, 1); ellipse(ctx, -r * .4, -r * .44, r * .2, r * .11, -.7); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fill(); ctx.restore();
  ctx.restore();
}
function _fx_gem(ctx, x, y, r, col = '#3EC9FF') {
  const lw = Math.max(2 * U, r * .12);
  const P = [[-r, -.3 * r], [-.55 * r, -.78 * r], [.55 * r, -.78 * r], [r, -.3 * r], [0, .95 * r]];
  ctx.save(); ctx.translate(x, y);
  pathPts(ctx, P); ctx.fillStyle = col; ctx.fill();
  pathPts(ctx, [[-r, -.3 * r], [r, -.3 * r], [0, .95 * r]]); ctx.fillStyle = darken(col, .2); ctx.fill();
  pathPts(ctx, [[-.34 * r, -.3 * r], [.34 * r, -.3 * r], [0, .95 * r]]); ctx.fillStyle = col; ctx.fill();
  pathPts(ctx, [[-.55 * r, -.78 * r], [-.22 * r, -.3 * r], [.22 * r, -.3 * r], [.55 * r, -.78 * r]]); ctx.fillStyle = lighten(col, .4); ctx.fill();
  pathPts(ctx, P); fillStroke(ctx, null, lw);
  _fx_sparkPath(ctx, -r * .45, -r * .5, r * .28); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.restore();
}
function _fx_cash(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y);
  rrect(ctx, -r, -r * .56, 2 * r, 1.12 * r, r * .14); fillStroke(ctx, '#4CD475', Math.max(2 * U, r * .1));
  rrect(ctx, -r * .78, -r * .36, 1.56 * r, .72 * r, r * .1); fillStroke(ctx, null, Math.max(1.5 * U, r * .06), '#1E8F48');
  circle(ctx, 0, 0, r * .25); fillStroke(ctx, '#A8F2BE', Math.max(1.5 * U, r * .06), '#1E8F48');
  ctx.restore();
}
// FX.icon(ctx, kind, x, y, r, o): reward icons. kind 'coin'|'hex'|'gem'|'cash'|'star'|'heart'; r = radius; o {flip, col}
FX.icon = function (ctx, kind, x, y, r, o = {}) {
  const lw = Math.max(2.5 * U, r * .13);
  if (typeof kind === 'function') return kind(ctx, x, y, r, o);
  if (kind === 'coin' || kind === 'hex') return _fx_coin(ctx, x, y, r, o.flip ?? 1, kind === 'hex');
  if (kind === 'gem') return _fx_gem(ctx, x, y, r, o.col);
  if (kind === 'cash') return _fx_cash(ctx, x, y, r);
  if (kind === 'heart') { _fx_heartPath(ctx, x, y, r); fillStroke(ctx, o.col || '#FF4F7B', lw); ellipse(ctx, x - r * .45, y - r * .42, r * .2, r * .13, -.6); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fill(); return; }
  _fx_starPath(ctx, x, y, r, r * .48); fillStroke(ctx, o.col || '#FFD23C', lw);
  ellipse(ctx, x - r * .2, y - r * .3, r * .14, r * .09, -.6); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fill();
};
// ---------- particle shapes (drawn at the origin, s = radius, after translate/rotate) ----------
const _fx_SH = {
  circle(c, s, col, P) { circle(c, 0, 0, s); fillStroke(c, col, P.lw, P.ink); if (P.o.hl) { ellipse(c, -s * .35, -s * .38, s * .28, s * .17, -.6); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill(); } },
  square(c, s, col, P) { rrect(c, -s, -s, 2 * s, 2 * s, s * .28); fillStroke(c, col, P.lw, P.ink); },
  cube(c, s, col, P) {
    rrect(c, -s, -s, 2 * s, 2 * s, s * .24); c.fillStyle = col; c.fill();
    rrect(c, -s, -s, 2 * s, s * .7, s * .24); c.fillStyle = lighten(col, .3); c.fill();
    rrect(c, -s, -s, 2 * s, 2 * s, s * .24); fillStroke(c, null, P.lw, P.ink);
  },
  star(c, s, col, P) { _fx_starPath(c, 0, 0, s, s * .48); fillStroke(c, col, P.lw, P.ink); },
  spark(c, s, col, P) { _fx_sparkPath(c, 0, 0, s, 0); fillStroke(c, col, P.lw, P.ink); },
  streak(c, s, col, P) {
    const L = Math.max(s * 2.5, P.spd * (P.o.streak ?? .04));
    c.beginPath(); c.moveTo(-L, 0); c.lineTo(0, -s); c.arc(0, 0, s, -Math.PI / 2, Math.PI / 2); c.closePath();
    fillStroke(c, col, P.lw, P.ink);
  },
  line(c, s, col, P) { c.beginPath(); c.moveTo(-s, 0); c.lineTo(s, 0); c.lineWidth = P.o.w ?? 3 * U; c.strokeStyle = col; c.lineCap = 'round'; c.stroke(); },
  puff(c, s, col, P) {
    circle(c, 0, 0, s); fillStroke(c, P.o.shade || mixc(col, '#B3ABCB', .4), P.lw, P.ink);
    circle(c, -s * .08, -s * .14, s * .84); c.fillStyle = col; c.fill();
    ellipse(c, -s * .38, -s * .48, s * .2, s * .11, -.6); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill();
  },
  heart(c, s, col, P) { _fx_heartPath(c, 0, 0, s); fillStroke(c, col, P.lw, P.ink); ellipse(c, -s * .45, -s * .42, s * .2, s * .13, -.6); c.fillStyle = 'rgba(255,255,255,.8)'; c.fill(); },
  coin(c, s, col, P) { _fx_coin(c, 0, 0, s, Math.cos(P.age * (P.o.flipF ?? 9) * (.7 + .6 * P.R(14)) + P.R(16) * TAU)); },
  hex(c, s, col, P) { _fx_coin(c, 0, 0, s, Math.cos(P.age * (P.o.flipF ?? 9) * (.7 + .6 * P.R(14)) + P.R(16) * TAU), true); },
  gem(c, s, col, P) { _fx_gem(c, 0, 0, s, col); },
  cash(c, s, col, P) { c.scale(1, Math.max(.2, Math.abs(Math.cos(P.age * 6 + P.R(16) * TAU)))); _fx_cash(c, 0, 0, s); },
  confetti(c, s, col, P) {
    const f = Math.cos(P.age * (P.o.flutter ?? 9) * (.6 + .8 * P.R(14)) + P.R(16) * TAU);
    c.scale(1, Math.max(.12, Math.abs(f)));
    c.fillStyle = f > 0 ? col : darken(col, .2); c.fillRect(-s, -s * .55, 2 * s, 1.1 * s);
    if (P.lw) { c.lineWidth = P.lw; c.strokeStyle = P.ink; c.strokeRect(-s, -s * .55, 2 * s, 1.1 * s); }
  },
  drop(c, s, col, P) {
    if (P.o.orient === 'vel') { c.rotate(-Math.PI / 2); c.scale(1, 1 + Math.min(1, P.spd / (2200 * U))); }
    _fx_dropPath(c, 0, 0, s); fillStroke(c, col, P.lw, P.ink);
    ellipse(c, -s * .38, -s * .05, s * .16, s * .3, .3); c.fillStyle = 'rgba(255,255,255,.85)'; c.fill();
  },
  flake(c, s, col, P) {
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a);
      c.moveTo(0, 0); c.lineTo(ca * s, sa * s);
      const bx = ca * s * .55, by = sa * s * .55;
      c.moveTo(bx, by); c.lineTo(bx + Math.cos(a + .8) * s * .3, by + Math.sin(a + .8) * s * .3);
      c.moveTo(bx, by); c.lineTo(bx + Math.cos(a - .8) * s * .3, by + Math.sin(a - .8) * s * .3);
    }
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (P.lw) { c.lineWidth = s * .2 + P.lw * 2; c.strokeStyle = P.ink; c.stroke(); }
    c.lineWidth = s * .2; c.strokeStyle = col; c.stroke();
  },
  shard(c, s, col, P) {
    pathPts(c, [[0, -s * 1.5], [s * .55, -s * .1], [0, s * 1.2], [-s * .55, 0]]); fillStroke(c, col, P.lw, P.ink);
    pathPts(c, [[0, -s * 1.5], [s * .55, -s * .1], [0, -s * .05]]); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
  },
  ring(c, s, col, P) { circle(c, 0, 0, s); c.lineWidth = P.o.w ?? Math.max(2 * U, s * .2); c.strokeStyle = col; c.stroke(); },
  note(c, s, col, P) { _fx_note(c, 0, 0, s, col, P.lw || 3 * U, P.R(17) < .5); },
};
function _fx_note(c, x, y, s, col, lw, dbl) {
  c.save(); c.translate(x, y);
  c.beginPath();
  if (dbl) { c.moveTo(-s * .55, s * .55); c.lineTo(-s * .55, -s * .9); c.lineTo(s * .75, -s * 1.2); c.lineTo(s * .75, s * .25); }
  else { c.moveTo(-s * .05, s * .55); c.lineTo(-s * .05, -s * 1.1); c.quadraticCurveTo(s * .2, -s * .5, s * .75, -s * .55); }
  c.lineWidth = s * .2 + lw * 2; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
  c.lineWidth = s * .2; c.strokeStyle = col; c.stroke();
  const heads = dbl ? [[-s * .8, s * .62], [s * .5, s * .32]] : [[-s * .3, s * .62]];
  for (const [hx, hy] of heads) { ellipse(c, hx, hy, s * .32, s * .24, -.4); fillStroke(c, col, lw); }
  c.restore();
}
// =====================================================================================
// A. FX.emit(ctx, t, o): the generic analytic particle system. Returns the number drawn.
//   o: { t0, dur (emission window; 0 = one burst), n (burst count) | rate (per s), seed, jitter,
//        x, y | x0..x1, y0..y1 (area) | path(ts, u, i) -> [x, y]; r (spawn disc radius), squash,
//        angle (rad, default up), spread (rad), speed [min,max] px/s, vel [vx,vy] (inherited),
//        gravity (px/s^2 or [gx,gy]), drag (1/s), floor (y: bounce + slide), bounce, friction,
//        wobble (px), wobbleF (Hz), wobbleRamp, life [min,max] s, size [min,max] px (radius),
//        sol (size over life: end multiplier | array of keys | fn(k, age, i)), pop (s, pop-in),
//        spin [min,max] rad/s, rot0, orient 'vel', colors[] | col, colorLife[],
//        shape: 'circle'|'square'|'cube'|'star'|'spark'|'streak'|'line'|'puff'|'heart'|'coin'|'hex'|
//               'gem'|'cash'|'confetti'|'drop'|'flake'|'shard'|'ring'|'note' | fn(ctx, s, col, P) | array,
//        outline (bool), lw, ink, fade (fraction of life), fadeIn, alpha, blend (composite op), streak, hl }
// =====================================================================================
FX.emit = function (ctx, t, o = {}) {
  const t0 = o.t0 ?? 0;
  if (t < t0) return 0;
  const seed = o.seed ?? 1, rate = o.rate || 0;
  const dur = o.dur ?? (rate ? Infinity : 0);
  const lifeMax = Array.isArray(o.life) ? Math.max(o.life[0], o.life[1]) : (o.life ?? 1);
  if (t > t0 + (isFinite(dur) ? dur : 0) + lifeMax && isFinite(dur)) return 0;
  let i0 = 0, i1;
  if (rate) {
    const nMax = isFinite(dur) ? Math.ceil(dur * rate) : 1e9;
    i0 = Math.max(0, Math.floor((t - t0 - lifeMax) * rate) - 1);
    i1 = Math.min(nMax - 1, Math.floor((t - t0) * rate));
  } else i1 = (o.n ?? 20) - 1;
  const g = o.gravity ?? 0, gx = Array.isArray(g) ? g[0] : 0, gy = Array.isArray(g) ? g[1] : g;
  const drag = o.drag ?? 0, ang0 = o.angle ?? -Math.PI / 2, spread = o.spread ?? TAU;
  const shapes = Array.isArray(o.shape) ? o.shape : [o.shape || 'circle'];
  const cols = o.colors || [o.col || '#FFFFFF'];
  const fade = o.fade ?? .3, fadeIn = o.fadeIn ?? 0, alpha = o.alpha ?? 1;
  const base = ctx.getTransform();
  const prevA = ctx.globalAlpha, prevC = ctx.globalCompositeOperation;
  if (o.blend) ctx.globalCompositeOperation = o.blend;
  let drawn = 0;
  for (let i = i0; i <= i1; i++) {
    const R = k => _fx_h(seed, i, k);
    const ts = rate ? t0 + (i + R(0) * (o.jitter ?? .9)) / rate : t0 + (dur > 0 && isFinite(dur) ? R(0) * dur : 0);
    const age = t - ts;
    if (age < 0 || (rate && ts > t0 + dur)) continue;
    const life = _fx_rg(o.life ?? 1, R(1));
    if (age > life) continue;
    const k = age / life;
    let sx, sy;
    if (o.path) { const p = o.path(ts, R(2), i); sx = p[0]; sy = p[1]; }
    else if (o.x0 !== undefined) { sx = lerp(o.x0, o.x1 ?? o.x0, R(2)); const ya = o.y0 ?? o.y ?? 0; sy = lerp(ya, o.y1 ?? ya, R(3)); }
    else { sx = o.x ?? CX; sy = o.y ?? CY; }
    if (o.r) { const a = R(4) * TAU, d = Math.sqrt(R(5)) * o.r; sx += Math.cos(a) * d; sy += Math.sin(a) * d * (o.squash ?? 1); }
    const a = ang0 + (R(6) - .5) * spread, sp = _fx_rg(o.speed ?? [100 * U, 300 * U], R(7));
    let vx = Math.cos(a) * sp, vy = Math.sin(a) * sp;
    if (o.vel) { vx += o.vel[0]; vy += o.vel[1]; }
    let x = _fx_mot(sx, vx, gx, drag, age), y = _fx_mot(sy, vy, gy, drag, age);
    let cvx = _fx_vel(vx, gx, drag, age), cvy = _fx_vel(vy, gy, drag, age), tHit = age;
    if (o.floor !== undefined && y > o.floor && sy <= o.floor) {
      let lo = 0, hi = age;
      for (let it = 0; it < 14; it++) { const m = (lo + hi) / 2; if (_fx_mot(sy, vy, gy, drag, m) >= o.floor) hi = m; else lo = m; }
      tHit = hi;
      const hx = _fx_mot(sx, vx, gx, drag, tHit), hvx = _fx_vel(vx, gx, drag, tHit), hvy = _fx_vel(vy, gy, drag, tHit);
      const a2 = age - tHit, vb = -hvy * (o.bounce ?? .3), yb = vb * a2 + .5 * gy * a2 * a2, fr = o.friction ?? 6;
      y = Math.min(o.floor, o.floor + yb);
      x = hx + hvx * (1 - Math.exp(-fr * a2)) / fr;
      cvx = hvx * Math.exp(-fr * a2); cvy = yb < 0 ? vb + gy * a2 : 0;
    }
    if (o.wobble) { const w = o.wobble * (o.wobbleRamp ? 1 - Math.exp(-age * o.wobbleRamp) : 1); x += Math.sin(age * (o.wobbleF ?? 2.2) * TAU + R(8) * TAU) * w; }
    let s = _fx_rg(o.size ?? [6 * U, 12 * U], R(9));
    const sol = o.sol;
    if (typeof sol === 'function') s *= sol(k, age, i);
    else if (Array.isArray(sol)) s *= _fx_kfa(sol, k);
    else if (typeof sol === 'number') s *= lerp(1, sol, k);
    if (o.pop) s *= backOut(clamp(age / o.pop));
    if (s <= .05) continue;
    let al = alpha;
    if (fade > 0 && k > 1 - fade) al *= (1 - k) / fade;
    if (fadeIn > 0) al *= clamp(k / fadeIn);
    if (al <= .003) continue;
    let col = cols[Math.floor(R(10) * cols.length) % cols.length];
    if (o.colorLife) col = o.colorLife[Math.min(o.colorLife.length - 1, Math.floor(k * o.colorLife.length))];
    const spd = Math.hypot(cvx, cvy);
    let rot;
    if (o.orient === 'vel') rot = Math.atan2(cvy, cvx);
    else { const spin = _fx_rg(o.spin ?? 0, R(11)) * (R(12) < .5 ? -1 : 1); rot = (o.rot0 ?? R(13) * TAU) + spin * tHit; }
    ctx.setTransform(base); ctx.translate(x, y); if (rot) ctx.rotate(rot);
    ctx.globalAlpha = prevA * al;
    const shp = shapes[Math.floor(R(15) * shapes.length) % shapes.length];
    const P = { k, age, i, R, spd, vx: cvx, vy: cvy, o, lw: o.outline ? (o.lw ?? Math.max(2 * U, s * .16)) : 0, ink: o.ink || INK };
    if (typeof shp === 'function') shp(ctx, s, col, P); else (_fx_SH[shp] || _fx_SH.circle)(ctx, s, col, P);
    drawn++;
  }
  ctx.setTransform(base); ctx.globalAlpha = prevA; ctx.globalCompositeOperation = prevC;
  return drawn;
};
// =====================================================================================
// B. Effects built on the particle system
// =====================================================================================
// FX.glow(ctx, t, o): soft radial glow. o {x, y, r, col, alpha, pulse (Hz), comp}
FX.glow = function (ctx, t, o = {}) {
  const x = o.x ?? CX, y = o.y ?? CY, r = Math.max(1, (o.r ?? 200 * U) * (o.pulse ? 1 + .08 * Math.sin(t * TAU * o.pulse) : 1));
  const col = o.col ?? '#FFF3B0', a = o.alpha ?? .8;
  if (a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(.35, rgba(col, a * .45)); g.addColorStop(1, rgba(col, 0));
  const pc = ctx.globalCompositeOperation; if (o.comp) ctx.globalCompositeOperation = o.comp;
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = pc;
};
// FX.confetti(ctx, t, o): o {kind 'burst'|'cannons'|'rain', t0, x, y, n, rate, dur, colors, angle, spread, speed, size, seed}
//   burst ~2 s, cannons from the two bottom corners, rain = continuous fall over the area x0..x1 from y0
FX.confetti = function (ctx, t, o = {}) {
  const kind = o.kind || 'burst', t0 = o.t0 ?? 0, seed = o.seed ?? 7;
  const common = { seed, colors: o.colors || _FX_CONF, shape: o.shapes || ['confetti', 'confetti', 'confetti', 'confetti', 'star'], fade: .2, outline: false, flutter: 10 };
  if (kind === 'rain') return FX.emit(ctx, t, Object.assign(common, {
    t0, dur: o.dur ?? Infinity, rate: o.rate ?? 70, x0: o.x0 ?? -.05 * W, x1: o.x1 ?? 1.05 * W, y0: o.y0 ?? -60 * U, y1: o.y1 ?? -20 * U,
    angle: Math.PI / 2, spread: .6, speed: [150 * U, 320 * U], gravity: 220 * U, drag: 1.4, wobble: 28 * U, wobbleF: .9,
    life: o.life ?? [2.6, 3.6], size: o.size ?? [10 * U, 16 * U], spin: [2, 6], fade: .12,
  }));
  const cannons = kind === 'cannons';
  const B = cannons ? [[o.x0 ?? 0, o.y ?? H, -Math.PI * .37], [o.x1 ?? W, o.y ?? H, -Math.PI * .63]] : [[o.x ?? CX, o.y ?? CY, o.angle ?? -Math.PI / 2]];
  let n = 0;
  B.forEach((b, j) => n += FX.emit(ctx, t, Object.assign({}, common, {
    seed: seed + j * 13, t0, dur: o.dur ?? .05, n: o.n ?? (cannons ? 60 : 70), x: b[0], y: b[1], r: 12 * U, angle: b[2],
    spread: o.spread ?? (cannons ? .5 : 2.5), speed: o.speed ?? (cannons ? [1500 * U, 2900 * U] : [700 * U, 1800 * U]),
    drag: 2.6, gravity: 760 * U, wobble: 24 * U, wobbleRamp: 1.2, wobbleF: 1.1, life: o.life ?? [1.7, 2.5],
    size: o.size ?? [10 * U, 16 * U], spin: [3, 10], pop: .05,
  })));
  return n;
};
// FX.sparks(ctx, t, o): hot streaks with glow. o {t0, x, y, n 18, angle, spread, speed, gravity, life, colors, glow, seed}
FX.sparks = function (ctx, t, o = {}) {
  const t0 = o.t0 ?? 0, a = t - t0, x = o.x ?? CX, y = o.y ?? CY;
  if (a < 0 || a > 1.2) return;
  if (o.glow !== false && a < .12) FX.glow(ctx, t, { x, y, r: (o.r ?? 110 * U) * (1 + a * 4), col: o.glowCol ?? '#FFD23C', alpha: .85 * (1 - a / .12) });
  const base = {
    t0, seed: o.seed ?? 13, x, y, n: o.n ?? 18, r: 6 * U, angle: o.angle ?? -Math.PI / 2, spread: o.spread ?? TAU,
    speed: o.speed ?? [800 * U, 1800 * U], drag: o.drag ?? 4.5, gravity: o.gravity ?? 900 * U, life: o.life ?? [.22, .48],
    shape: 'streak', orient: 'vel', streak: .07, fade: .5, sol: .3,
  };
  if (o.glow !== false) FX.emit(ctx, t, Object.assign({}, base, { colors: [o.glowCol ?? '#FF9A2E'], size: [14 * U, 19 * U], alpha: .45 }));
  FX.emit(ctx, t, Object.assign({}, base, { colors: o.colors || ['#FFFFFF', '#FFF6B0', '#FFE14D'], size: o.size ?? [6 * U, 9 * U], outline: o.outline ?? false }));
};
// FX.smoke(ctx, t, o): soft outlined puffs that grow and fade. o {t0, x, y, n | rate, dur, col, size, speed, life,
//   angle, spread, gravity (negative rises), outline, seed}. o.kind 'poof' -> FX.poof (cloud that hides a swap)
FX.smoke = function (ctx, t, o = {}) {
  if (o.kind === 'poof') return FX.poof(ctx, t, o);
  const col = o.col ?? '#FFFFFF';
  return FX.emit(ctx, t, {
    t0: o.t0 ?? 0, seed: o.seed ?? 3, x: o.x, y: o.y, r: o.r ?? 22 * U, n: o.n ?? 8, rate: o.rate, dur: o.dur ?? (o.rate ? 1 : .15),
    angle: o.angle ?? -Math.PI / 2, spread: o.spread ?? 1.3, speed: o.speed ?? [60 * U, 170 * U], drag: 1.5, gravity: o.gravity ?? -50 * U,
    wobble: 10 * U, wobbleF: .7, life: o.life ?? [.8, 1.3], size: o.size ?? [40 * U, 66 * U], sol: o.sol ?? (k => .45 + 1.3 * easeOut(k)), pop: .08,
    shape: 'puff', colors: [col], outline: o.outline ?? true, ink: o.ink ?? _fx_softInk(col), lw: o.lw ?? 3.5 * U, fade: .45, shade: o.shade,
  });
};
// FX.poof(ctx, t, o): the big opaque POOF cloud that hides a character swap. Returns cover 0..1 (1 = fully hidden).
//   o {t0, x, y, r 170U, hold .45 (s fully covered), tin 2f, tout 6f, col, ink, debris true, debrisCols, sparkles true, squash, seed}
//   Swap the character underneath while the return value is 1.
FX.poof = function (ctx, t, o = {}) {
  const t0 = o.t0 ?? 0, a = t - t0, x = o.x ?? CX, y = o.y ?? CY, r = o.r ?? 170 * U, seed = o.seed ?? 5;
  const tin = o.tin ?? 2 / 30, hold = o.hold ?? .45, tout = o.tout ?? .2, end = tin + hold + tout;
  if (a < 0) return 0;
  const sc = r / (170 * U);
  if (o.debris !== false) FX.emit(ctx, t, {
    t0: t0 + tin * .5, seed: seed + 1, n: o.nDebris ?? 9, x, y, r: r * .3, angle: -Math.PI / 2, spread: TAU * .8,
    speed: [520 * U * sc, 1050 * U * sc], gravity: 2000 * U * sc, drag: .8, life: [.45, .8], size: [8 * U * sc, 14 * U * sc],
    shape: 'cube', colors: o.debrisCols ?? ['#FFFFFF', '#FFD23C', '#FF5E7E', '#8FD3FF'], outline: true, lw: 3 * U, spin: [6, 14], fade: .25,
  });
  let cover = 0;
  if (a <= end) {
    const grow = a < tin ? backOut(a / tin, 2.4) : 1, q = clamp((a - tin - hold) / tout), R = r * (.3 + .7 * grow);
    cover = a < tin ? clamp(a / tin) : (q > 0 ? 1 - q : 1);
    const n = o.n ?? 10, P = [];
    for (let i = 0; i < n; i++) {
      const ang = i === 0 ? 0 : (i - 1) / (n - 1) * TAU + _fx_h(seed, i, 1) * .5;
      const dist = i === 0 ? 0 : R * (.5 + .15 * _fx_h(seed, i, 2));
      const pr = i === 0 ? R * .62 : R * (.36 + .16 * _fx_h(seed, i, 3));
      const boil = 1 + .05 * Math.sin(a * 17 + i * 1.7);
      const out = 1 + q * (1 + .6 * _fx_h(seed, i, 4));
      P.push([x + Math.cos(ang) * dist * out, y + Math.sin(ang) * dist * out * (o.squash ?? .85) - q * R * .12, Math.max(.1, pr * boil * (1 - .8 * easeIn(q)))]);
    }
    const pa = ctx.globalAlpha; ctx.globalAlpha = pa * (1 - easeIn(q) * .85);
    _fx_cloud(ctx, P, o.col ?? '#FFFFFF', { ink: o.ink ?? '#8C82AA', lw: (o.lw ?? 5 * U), shade: o.shade, glossMin: R * .3 });
    ctx.globalAlpha = pa;
  }
  if (o.sparkles !== false) FX.emit(ctx, t, {
    t0: t0 + tin, dur: hold * .8, seed: seed + 2, n: o.nSparks ?? 9, x, y, r: r * 1.05, angle: -Math.PI / 2, spread: TAU, speed: [30 * U, 110 * U],
    life: [.28, .45], size: [11 * U * sc, 20 * U * sc], sol: k => Math.sin(Math.PI * k), shape: 'spark', colors: ['#FFFFFF', '#FFF3A0', '#BFF6FF'],
    outline: true, lw: 2.5 * U, ink: '#8C82AA', fade: 0,
  });
  return cover;
};
// FX.dust(ctx, t, o): ground dust. o {kind 'land'|'run'|'skid'|'puff', t0, x, y (ground), dir (travel 1/-1), w, power,
//   dur + rate (run/skid), path(ts) -> [x, y] (feet position for run/skid), col, size, seed}
FX.dust = function (ctx, t, o = {}) {
  const kind = o.kind || 'land', col = o.col ?? '#F7EEE2', t0 = o.t0 ?? 0, x = o.x ?? CX, y = o.y ?? FLOOR, seed = o.seed ?? 9, dir = o.dir ?? 1, pw = o.power ?? 1;
  const puff = { shape: 'puff', colors: [col], outline: true, ink: o.ink ?? '#B59F86', lw: 3 * U, shade: o.shade ?? '#E6D6C2', fade: .4, pop: .06 };
  const sz = (a, b) => o.size ? [o.size * .7, o.size * 1.2] : [a * U, b * U];
  if (kind === 'land') {
    const w = o.w ?? 110 * U; let n = 0;
    for (const sd of [-1, 1]) n += FX.emit(ctx, t, Object.assign({}, puff, {
      t0, seed: seed + sd, n: o.n ?? 4, x: x + sd * w * .42, y: y - 6 * U, r: 10 * U, squash: .3, angle: sd > 0 ? -.1 : Math.PI + .1, spread: .35,
      speed: [380 * U * pw, 820 * U * pw], drag: 5.5, gravity: -70 * U, life: [.22, .4], size: sz(7, 13), sol: k => (1 + .5 * easeOut(k)) * (1 - k * k * .7),
    }));
    return n;
  }
  if (kind === 'run' || kind === 'skid') {
    const skid = kind === 'skid';
    return FX.emit(ctx, t, Object.assign({}, puff, {
      t0, dur: o.dur ?? 1, rate: o.rate ?? (skid ? 30 : 9), seed, path: o.path || (() => [x, y]), r: 6 * U, squash: .4,
      angle: dir > 0 ? Math.PI + .35 : -.35, spread: .6, speed: skid ? [260 * U, 560 * U] : [80 * U, 200 * U], drag: 3, gravity: -50 * U,
      life: skid ? [.35, .6] : [.35, .55], size: skid ? sz(16, 30) : sz(12, 22), sol: k => .6 + .9 * easeOut(k),
    }));
  }
  return FX.emit(ctx, t, Object.assign({}, puff, { t0, seed, n: o.n ?? 6, x, y, r: 8 * U, angle: -Math.PI / 2, spread: Math.PI * 1.2, speed: [150 * U * pw, 380 * U * pw], drag: 5, life: [.4, .65], size: sz(16, 28), sol: k => 1 + .6 * k }));
};
// FX.fire(ctx, t, o): flat layered flame tongues with outline + embers.
//   o {x, y (base centre), size (flame height 170U), w (base width), intensity 1, t0 (ignite), dur (Infinity), n (tongues),
//      wind (-1..1 lean), flicker 12 (Hz shape steps), embers true, glow true, cols [outer, mid, core], ink, seed}
FX.fire = function (ctx, t, o = {}) {
  const x = o.x ?? CX, y = o.y ?? FLOOR, size = o.size ?? 170 * U, I = o.intensity ?? 1, t0 = o.t0 ?? 0, seed = o.seed ?? 4;
  const w = o.w ?? size * .75, a = t - t0, dur = o.dur ?? Infinity;
  if (a < 0) return;
  const env = backOut(clamp(a / (2 / 30 + .03)), 1.6) * (1 - easeIn(clamp((a - dur) / .3)));
  if (o.embers !== false) FX.emit(ctx, t, {
    t0, dur: isFinite(dur) ? dur + .2 : Infinity, rate: 12 * I * Math.max(1, w / size), seed: seed + 5, x0: x - w * .4, x1: x + w * .4, y0: y - size * I * .3, y1: y - size * I * .55,
    angle: -Math.PI / 2, spread: .7, speed: [150 * U, 340 * U], drag: .8, gravity: -90 * U, wobble: 14 * U, wobbleF: 1.4, life: [.5, 1],
    size: [3.5 * U, 7 * U], sol: .2, colors: ['#FFE14D', '#FF9A1F', '#FFF3B0'], shape: ['circle', 'circle', 'spark'], outline: false,
  });
  if (env <= .001) return;
  const h0 = size * I * env, n = o.n ?? Math.max(3, Math.round(w / (size * .3)));
  const step = Math.floor(t * (o.flicker ?? 12));
  const [cO, cM, cC] = o.cols || ['#FF5A26', '#FF9F1C', '#FFE45C'];
  const ink = o.ink ?? '#8A2414', lw = o.lw ?? Math.max(3.5 * U, size * .028);
  if (o.glow !== false) { const gr = h0 * 1.1, sx = Math.max(1, w * .62 / gr); ctx.save(); ctx.translate(x, y - h0 * .4); ctx.scale(sx, 1); FX.glow(ctx, t, { x: 0, y: 0, r: gr, col: '#FF9A2E', alpha: .32 * env }); ctx.restore(); }
  const T = [];
  for (let j = 0; j < n; j++) {
    const u = n === 1 ? .5 : j / (n - 1), center = 1 - Math.abs(u - .5) * 2;
    const bx = x - w / 2 + u * w + (_fx_h(seed, j, 1) - .5) * w / n * .5;
    const hh = h0 * (.42 + .58 * Math.pow(center, .7) * (.75 + .25 * _fx_h(seed, j, 2))) * (.8 + .32 * _fx_h(seed, j, step + 100));
    const bw = Math.max(w / n * 1.45, size * .26) * (.85 + .3 * _fx_h(seed, j, 3));
    const lean = (noise1(t * 1.3 + j * 3.1, seed) * .2 + (_fx_h(seed, j, step + 200) - .5) * .18 + (o.wind ?? 0) * .5) * hh;
    T.push([bx, hh, bw, lean]);
  }
  const layer_ = (kh, kw, dy) => { ctx.beginPath(); for (const [bx, hh, bw, ln] of T) _fx_tongue(ctx, bx, y - dy, hh * kh, bw * kw / 2, ln * kh); };
  layer_(1, 1, 0); ctx.lineWidth = lw * 2; ctx.strokeStyle = ink; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = cO; ctx.fill();
  layer_(.7, .66, size * .02); ctx.fillStyle = cM; ctx.fill();
  layer_(.42, .4, size * .035); ctx.fillStyle = cC; ctx.fill();
};
// FX.rings(ctx, t, o): expanding outline rings / pulse (the gold ring burst on reveals).
//   o {t0, x, y, r0 20U, r1 190U, n 1, gap .08, dur .5, col '#FFD23C', lw 9U, squash 1, sparkles true, ticks false, ink (outline), seed}
FX.rings = function (ctx, t, o = {}) {
  const t0 = o.t0 ?? 0, x = o.x ?? CX, y = o.y ?? CY, dur = o.dur ?? .5, n = o.n ?? 1, gap = o.gap ?? .08;
  const r0 = o.r0 ?? 20 * U, r1 = o.r1 ?? 190 * U, lw = o.lw ?? 11 * U, sq = o.squash ?? 1, col = o.col ?? '#FFD23C';
  if (t < t0 || t > t0 + dur + gap * n + .1) return;
  for (let j = 0; j < n; j++) {
    const k = (t - t0 - j * gap) / dur; if (k < 0 || k > 1) continue;
    const rr = lerp(r0, r1, easeOut(k)), w = lw * Math.pow(1 - k, .6) + U;
    const cj = Array.isArray(col) ? col[j % col.length] : col;
    ellipse(ctx, x, y, rr, rr * sq);
    if (o.ink) { ctx.lineWidth = w + 4 * U; ctx.strokeStyle = rgba(o.ink, 1 - k * k); ctx.stroke(); }
    ctx.lineWidth = w; ctx.strokeStyle = rgba(cj, 1 - k * k * k); ctx.stroke();
  }
  const k = (t - t0) / dur;
  if (o.ticks && k < .6) {
    const rr = lerp(r0, r1, easeOut(clamp(k))), q = k / .6;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .13; const a1 = rr * (1.08 + .1 * q), a2 = rr * (1.08 + .1 * q) + 34 * U * (1 - q); ctx.moveTo(x + Math.cos(a) * a1, y + Math.sin(a) * a1 * sq); ctx.lineTo(x + Math.cos(a) * a2, y + Math.sin(a) * a2 * sq); }
    ctx.lineWidth = 5 * U * (1 - q) + U; ctx.strokeStyle = typeof o.ticks === 'string' ? o.ticks : (Array.isArray(col) ? col[0] : col); ctx.lineCap = 'round'; ctx.stroke();
  }
  if (o.sparkles !== false) FX.emit(ctx, t, {
    t0: t0 - .03, seed: o.seed ?? 17, n: o.nSparks ?? 9, x, y, r: r1 * .55, squash: sq, speed: [40 * U, 160 * U], angle: 0, spread: TAU,
    life: [.3, .55], size: [14 * U, 26 * U], sol: k => Math.sin(Math.PI * Math.min(1, k * 1.3)), shape: 'spark', colors: ['#FFFFFF', '#FFF3A0', '#FFD23C'], fade: 0, outline: true, lw: 2.5 * U, ink: '#C98A12',
  });
};
// FX.water(ctx, t, o): o.kind 'splash' (crown + droplets + ripple) | 'droplets' | 'ripple' | 'rain' | 'drip' | 'spray'
//   o {t0, x, y (surface / source), size 140U, col, floor (y for drops), dur, rate, period (drip), angle (spray), seed}
FX.water = function (ctx, t, o = {}) {
  const kind = o.kind || 'splash', x = o.x ?? CX, y = o.y ?? FLOOR, t0 = o.t0 ?? 0, seed = o.seed ?? 21, a = t - t0;
  const col = o.col ?? '#5CC8FF', size = o.size ?? 190 * U, sc = size / (140 * U);
  const drop = { shape: 'drop', colors: [col, lighten(col, .25)], outline: true, lw: 3 * U, ink: o.ink ?? INK, orient: 'vel', fade: .2 };
  const ripple = (tt0, n, r1) => FX.rings(ctx, t, { t0: tt0, x, y, r0: size * .25, r1, n, gap: .18, dur: .7, col: ['#FFFFFF', lighten(col, .5)], lw: 7 * U, squash: .28, sparkles: false });
  if (a < 0) return;
  if (kind === 'splash' || kind === 'droplets') {
    if (kind === 'splash') {
      ripple(t0, 2, size * 2.2);
      const k = clamp(a / .5);
      if (k < 1) {
        const rise = Math.pow(Math.sin(Math.PI * k), .7), rx = size * (.42 + .45 * easeOut(k)), ry = rx * .3, n = 9;
        ellipse(ctx, x, y, rx * .8, ry * .8); ctx.fillStyle = darken(col, .15); ctx.fill();
        ctx.beginPath();
        for (let j = 0; j < n; j++) {
          const th = Math.PI * (j / (n - 1)) * 1.15 - Math.PI * .075, cs = Math.cos(th), sn = Math.sin(th);
          const hh = size * (.5 + .45 * _fx_h(seed, j, 1)) * rise * (.75 + .25 * sn), bx = x + cs * rx, by = y + sn * ry * .6;
          _fx_tongue(ctx, bx, by, hh, size * .13, cs * hh * .45);
        }
        ctx.lineWidth = 7 * U; ctx.strokeStyle = o.ink ?? INK; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
        ellipse(ctx, x, y + ry * .25, rx * .95, ry * .55); ctx.fillStyle = col; ctx.fill();
        ctx.beginPath();
        for (let j = 0; j < n; j += 2) { const th = Math.PI * (j / (n - 1)) * 1.15 - Math.PI * .075, bx = x + Math.cos(th) * rx * .97; ctx.moveTo(bx - size * .04, y); ctx.lineTo(bx + Math.cos(th) * size * .12, y - size * .32 * rise); }
        ctx.lineWidth = 4 * U; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineCap = 'round'; ctx.stroke();
      }
    }
    FX.emit(ctx, t, Object.assign({}, drop, { t0, seed, n: o.n ?? 16, x, y: y - size * .15, r: size * .35, squash: .3, angle: -Math.PI / 2, spread: 2.3, speed: [520 * U * sc, 1150 * U * sc], gravity: 2500 * U, life: [.45, .8], size: [7 * U * sc, 12 * U * sc], floor: o.floor }));
    return;
  }
  if (kind === 'ripple') { const per = o.period ?? 0; const tt = per ? t0 + Math.floor(a / per) * per : t0; ripple(tt, o.n ?? 3, o.r1 ?? size * 2); return; }
  if (kind === 'rain') {
    const fl = o.floor ?? FLOOR;
    FX.emit(ctx, t, { t0, dur: o.dur ?? Infinity, rate: o.rate ?? 110, seed, x0: o.x0 ?? -W * .1, x1: o.x1 ?? W * 1.1, y0: o.y0 ?? -H * .08, y1: o.y1 ?? fl * .5,
      angle: Math.PI / 2 + (o.slant ?? .12), spread: .02, speed: [1900 * U, 2300 * U], life: [.25, .55], size: [2.6 * U, 3.6 * U], shape: 'streak', orient: 'vel', streak: .035,
      colors: ['#D6F1FF', '#BDE6FF'], alpha: .85, fade: .1 });
    FX.emit(ctx, t, { t0, dur: o.dur ?? Infinity, rate: (o.rate ?? 110) * .3, seed: seed + 3, x0: o.x0 ?? 0, x1: o.x1 ?? W, y0: fl, y1: o.y2 ?? Math.min(H, fl + H * .12), speed: 0, life: [.22, .32],
      size: [7 * U, 12 * U], sol: k => .4 + 2 * k, fade: .6, shape: (c, s, cl) => { ellipse(c, 0, 0, s, s * .3); c.lineWidth = 3 * U; c.strokeStyle = cl; c.stroke(); }, rot0: 0, colors: ['#E4F6FF'] });
    return;
  }
  if (kind === 'drip') {
    const per = o.period ?? 1.3, fl = o.floor ?? y + 300 * U, cyc = Math.floor(a / per), la = a - cyc * per, g = 2600 * U, r = (o.r ?? 13 * U);
    const fallT = Math.sqrt(2 * (fl - y) / g);
    if (la < .55) {
      const k = la / .55, s = r * (.3 + .7 * easeOut(k));
      ctx.save(); ctx.translate(x, y + s * 1.5); ctx.scale(1, 1 + .25 * k); _fx_dropPath(ctx, 0, 0, s); fillStroke(ctx, col, 3 * U); ctx.restore();
    } else if (la < .55 + fallT) {
      const f = la - .55, yy = y + r * 1.5 + .5 * g * f * f;
      ctx.save(); ctx.translate(x, yy); ctx.scale(1, 1 + Math.min(.6, g * f / (3000 * U))); _fx_dropPath(ctx, 0, 0, r); fillStroke(ctx, col, 3 * U);
      ellipse(ctx, -r * .38, -r * .05, r * .16, r * .3, .3); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill(); ctx.restore();
    }
    const hitT = t0 + cyc * per + .55 + fallT;
    if (t >= hitT) {
      FX.rings(ctx, t, { t0: hitT, x, y: fl, r0: 6 * U, r1: 70 * U, n: 2, gap: .12, dur: .45, col: ['#FFFFFF', lighten(col, .4)], lw: 5 * U, squash: .3, sparkles: false });
      FX.emit(ctx, t, Object.assign({}, drop, { t0: hitT, seed: seed + cyc, n: 6, x, y: fl - 4 * U, angle: -Math.PI / 2, spread: 2, speed: [250 * U, 480 * U], gravity: 2400 * U, life: [.25, .4], size: [4 * U, 6.5 * U] }));
    }
    return;
  }
  // spray (shower / hose)
  FX.emit(ctx, t, Object.assign({}, drop, { t0, dur: o.dur ?? Infinity, rate: o.rate ?? 60, seed, x, y, r: 10 * U, angle: o.angle ?? Math.PI / 2, spread: o.spread ?? .5, speed: [700 * U, 1050 * U], gravity: 1600 * U, life: [.35, .6], size: [5 * U, 8 * U] }));
  FX.emit(ctx, t, { t0, dur: o.dur ?? Infinity, rate: (o.rate ?? 60) * .8, seed: seed + 1, x, y, r: 10 * U, angle: o.angle ?? Math.PI / 2, spread: (o.spread ?? .5) * .8, speed: [800 * U, 1100 * U], gravity: 1600 * U, life: [.2, .4], size: [3 * U, 4 * U], shape: 'streak', orient: 'vel', streak: .05, colors: ['#FFFFFF', '#D6F1FF'], alpha: .8 });
};
// ---------- ice ----------
function _fx_cracks(ctx, x, y, R, k, seed, o = {}) {
  if (k <= 0) return;
  const nb = o.n ?? 6, sq = o.squash ?? 1, paths = [];
  for (let b = 0; b < nb; b++) {
    let ang = (b + _fx_h(seed, b, 1) * .6) / nb * TAU, px = x, py = y; const pts = [[px, py]];
    const segs = 5, L = R * (.55 + .45 * _fx_h(seed, b, 2));
    for (let s = 1; s <= segs; s++) {
      ang += (_fx_h(seed, b, 10 + s) - .5) * .9; px += Math.cos(ang) * L / segs; py += Math.sin(ang) * L / segs * sq; pts.push([px, py]);
      if (s === 2 && _fx_h(seed, b, 30) < .7) { const ba = ang + (_fx_h(seed, b, 31) < .5 ? .9 : -.9); paths.push([[px, py], [px + Math.cos(ba) * L * .25, py + Math.sin(ba) * L * .25 * sq], [px + Math.cos(ba + .3) * L * .4, py + Math.sin(ba + .3) * L * .4 * sq]]); }
    }
    paths.push(pts);
  }
  ctx.beginPath();
  for (const pts of paths) {
    const n = pts.length - 1, f = k * n; ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i <= n; i++) { if (i <= f) ctx.lineTo(pts[i][0], pts[i][1]); else { const u = f - (i - 1); if (u > 0) ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)); break; } }
  }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.lineWidth = o.lw ?? 7 * U; ctx.strokeStyle = o.col ?? 'rgba(255,255,255,.95)'; ctx.stroke();
  ctx.lineWidth = (o.lw ?? 7 * U) * .38; ctx.strokeStyle = o.ink ?? INK2; ctx.stroke();
}
// FX.ice(ctx, t, o): o.kind 'frost' (screen edges or rect x0..x1,y0..y1; o.k or t0/dur) | 'spread' (ground freezes from x,y; r, squash)
//   | 'block' (encase a region: x, y (bottom centre), w, h; crackT, breakT) | 'crack' (x, y, r, t0, dur) | 'crystals' (burst at x, y)
FX.ice = function (ctx, t, o = {}) {
  const kind = o.kind || 'spread', t0 = o.t0 ?? 0, a = t - t0, seed = o.seed ?? 31, x = o.x ?? CX, y = o.y ?? FLOOR;
  const shards = (tt0, n, sp, yy = y) => {
    FX.emit(ctx, t, { t0: tt0, seed, n, x, y: yy, r: 20 * U, angle: -Math.PI / 2, spread: 2.6, speed: [sp * .5, sp], gravity: 1500 * U, drag: .6, life: [.55, .9], size: [10 * U, 17 * U], spin: [4, 10], shape: 'shard', colors: ['#EAFBFF', '#BDEBFF', '#FFFFFF'], outline: true, lw: 3 * U, fade: .3 });
    FX.emit(ctx, t, { t0: tt0, seed: seed + 1, n: Math.round(n * .6), x, y: yy, r: 30 * U, angle: -Math.PI / 2, spread: 2.8, speed: [sp * .3, sp * .7], drag: 2.5, gravity: 200 * U, life: [.7, 1.2], size: [10 * U, 16 * U], spin: [1, 3], shape: 'flake', colors: ['#FFFFFF'], outline: true, lw: 2 * U, ink: '#6FB6D6', fade: .4 });
  };
  if (kind === 'frost') return _fx_frost(ctx, t, o);
  if (a < 0) return;
  if (kind === 'crystals') { shards(t0, o.n ?? 14, (o.speed ?? 950) * U); FX.rings(ctx, t, { t0, x, y, r0: 10 * U, r1: 160 * U, dur: .35, col: '#FFFFFF', lw: 10 * U, sparkles: true, seed }); return; }
  if (kind === 'crack') { _fx_cracks(ctx, x, y, o.r ?? 200 * U, easeOut(clamp(a / (o.dur ?? .25))), seed, o); return; }
  if (kind === 'spread') {
    const R = o.r ?? Math.min(W, H) * .7, sq = o.squash ?? .3, k = easeOut(clamp(a / (o.dur ?? .22))), r = Math.max(1, R * k), n = 30;
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const ang = i / (n * 2) * TAU, q = i % 2 ? .86 + .06 * _fx_h(seed, i, 1) : 1 + .06 * _fx_h(seed, i, 2);
      const px = x + Math.cos(ang) * r * q, py = y + Math.sin(ang) * r * q * sq; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, y - r * sq, 0, y + r * sq); g.addColorStop(0, '#DFF6FF'); g.addColorStop(1, '#A6DDF4');
    fillStroke(ctx, g, 4.5 * U);
    ctx.save(); ctx.clip();
    ctx.beginPath();
    for (let i = 0; i < 9; i++) { const ang = _fx_h(seed, i, 5) * TAU; ctx.moveTo(x + Math.cos(ang) * r * .15, y + Math.sin(ang) * r * .15 * sq); ctx.lineTo(x + Math.cos(ang + .3) * r * 1.1, y + Math.sin(ang + .3) * r * 1.1 * sq); }
    ctx.lineWidth = 5 * U; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.stroke();
    _fx_cracks(ctx, x, y, r * .85, clamp((a - .05) / .3), seed + 3, { squash: sq, lw: 6 * U, n: 7 });
    ctx.restore();
    if (a < .12) { ellipse(ctx, x, y, r * .5, r * .5 * sq); ctx.fillStyle = rgba('#FFFFFF', 1 - a / .12); ctx.fill(); }
    shards(t0, o.n ?? 12, 1000 * U, y - 20 * U);
    return;
  }
  // block
  const w = o.w ?? 260 * U, h = o.h ?? 520 * U;
  if (o.breakT !== undefined && t >= o.breakT) {
    const b = t - o.breakT;
    FX.emit(ctx, t, { t0: o.breakT, seed: seed + 9, n: 22, x0: x - w * .45, x1: x + w * .45, y0: y - h * .9, y1: y - h * .1, angle: -Math.PI / 2, spread: 2.6, speed: [400 * U, 1000 * U], gravity: 2200 * U, life: [.6, 1], size: [14 * U, 30 * U], spin: [4, 10], shape: 'shard', colors: ['#E8FAFF', '#BDEBFF'], outline: true, lw: 3.5 * U, fade: .3, floor: o.floor });
    if (b < .15) { rrect(ctx, x - w / 2, y - h, w, h, 26 * U); ctx.fillStyle = rgba('#FFFFFF', .8 * (1 - b / .15)); ctx.fill(); }
    return;
  }
  const gk = backOut(clamp(a / .22), 1.3), hh = h * gk, X = x - w / 2, Y = y - hh, rr_ = 26 * U;
  rrect(ctx, X, Y, w, hh, rr_);
  const g = ctx.createLinearGradient(0, Y, 0, y); g.addColorStop(0, 'rgba(214,246,255,.62)'); g.addColorStop(1, 'rgba(130,206,242,.68)');
  fillStroke(ctx, g, 5 * U);
  ctx.save(); rrect(ctx, X, Y, w, hh, rr_); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  for (const [fx_, fw] of [[.12, .12], [.3, .05], [.7, .04]]) { ctx.beginPath(); ctx.moveTo(X + w * fx_, y + 10 * U); ctx.lineTo(X + w * (fx_ + fw), y + 10 * U); ctx.lineTo(X + w * (fx_ + fw) + w * .5, Y - 10 * U); ctx.lineTo(X + w * fx_ + w * .5, Y - 10 * U); ctx.fill(); }
  rrect(ctx, X - 4 * U, Y - 4 * U, w + 8 * U, 24 * U, 12 * U); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fill();
  if (o.crackT !== undefined && t > o.crackT) _fx_cracks(ctx, x + w * .12, Y + hh * .38, Math.max(w, hh) * .55, easeOut(clamp((t - o.crackT) / .2)), seed + 4, { lw: 7 * U });
  ctx.restore();
  rrect(ctx, X + 11 * U, Y + 11 * U, w - 22 * U, hh - 22 * U, 16 * U); ctx.lineWidth = 3 * U; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const tw = Math.max(0, Math.sin(t * 5 + i * 2.1));
    _fx_sparkPath(ctx, X + w * [.85, .2, .6][i], Y + hh * [.12, .55, .85][i], 16 * U * tw); ctx.fillStyle = '#FFFFFF'; ctx.fill();
  }
  if (a < .35) shards(t0, 8, 700 * U, y - 10 * U);
};
function _fx_frost(ctx, t, o) {
  const k = o.k ?? easeOut(clamp((t - (o.t0 ?? 0)) / (o.dur ?? 1.2)));
  if (k <= 0) return;
  const x0 = o.x0 ?? 0, y0 = o.y0 ?? 0, x1 = o.x1 ?? W, y1 = o.y1 ?? H, seed = o.seed ?? 31;
  const Wd = x1 - x0, Hd = y1 - y0, per = 2 * (Wd + Hd), D = (o.depth ?? Math.min(Wd, Hd) * .16) * k, step = 30 * U;
  const corners = [0, Wd, Wd + Hd, 2 * Wd + Hd, per];
  const pts = [], branches = [];
  for (let s = 0, j = 0; s < per; s += step, j++) {
    let px, py, nx, ny;
    if (s < Wd) { px = x0 + s; py = y0; nx = 0; ny = 1; }
    else if (s < Wd + Hd) { px = x1; py = y0 + s - Wd; nx = -1; ny = 0; }
    else if (s < 2 * Wd + Hd) { px = x1 - (s - Wd - Hd); py = y1; nx = 0; ny = -1; }
    else { px = x0; py = y1 - (s - 2 * Wd - Hd); nx = 1; ny = 0; }
    const dc = Math.min(...corners.map(c => Math.abs(s - c)));
    const boost = 1 + 1.4 * Math.exp(-dc / (Math.min(Wd, Hd) * .18));
    const d = D * boost * (j % 2 ? .5 + .25 * _fx_h(seed, j, 1) : .85 + .5 * _fx_h(seed, j, 2)) * (.75 + .25 * noise1(s / (200 * U), seed));
    pts.push([px + nx * d, py + ny * d]);
    if (j % 3 === 0) branches.push([px + nx * d * .3, py + ny * d * .3, nx, ny, d]);
  }
  ctx.beginPath(); ctx.rect(x0 - 2, y0 - 2, Wd + 4, Hd + 4);
  ctx.moveTo(pts[0][0], pts[0][1]); for (let i = pts.length - 1; i >= 1; i--) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath();
  ctx.fillStyle = rgba('#EAF9FF', .9 * Math.min(1, k * 1.5)); ctx.fill('evenodd');
  pathPts(ctx, pts); ctx.lineWidth = 4 * U; ctx.strokeStyle = '#8CCFEA'; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.beginPath();
  for (const [bx, by, nx, ny, d] of branches) {
    const L = d * 1.25, ex = bx + nx * L, ey = by + ny * L; ctx.moveTo(bx, by); ctx.lineTo(ex, ey);
    const mx = bx + nx * L * .5, my = by + ny * L * .5, tx = -ny, ty = nx;
    ctx.moveTo(mx, my); ctx.lineTo(mx + (nx + tx) * L * .25, my + (ny + ty) * L * .25);
    ctx.moveTo(mx, my); ctx.lineTo(mx + (nx - tx) * L * .25, my + (ny - ty) * L * .25);
  }
  ctx.lineWidth = 3.5 * U; ctx.strokeStyle = 'rgba(150,212,238,.9)'; ctx.lineCap = 'round'; ctx.stroke();
  const fl = Math.min(Wd, Hd) * .07 * k;
  for (const [cx_, cy_] of [[x0 + fl * 1.6, y0 + fl * 1.6], [x1 - fl * 1.6, y0 + fl * 1.6], [x0 + fl * 1.6, y1 - fl * 1.6], [x1 - fl * 1.6, y1 - fl * 1.6]]) {
    ctx.save(); ctx.translate(cx_, cy_); ctx.rotate(t * .3); _fx_SH.flake(ctx, fl, '#FFFFFF', { lw: 2.5 * U, ink: '#7DC3E0', o: {} }); ctx.restore();
  }
}
// FX.explosion(ctx, t, o): staged over ~0.6 s: flash (0-.06), fireball (0-.5), shock ring (0-.32), sparks, debris, smoke (to ~1.3 s)
//   o {t0, x, y, size 220U, squash 1 (ring), debris colours, flash true, smoke true, seed}
FX.explosion = function (ctx, t, o = {}) {
  const t0 = o.t0 ?? 0, a = t - t0, x = o.x ?? CX, y = o.y ?? CY, S = o.size ?? 220 * U, seed = o.seed ?? 41, sc = S / (220 * U);
  if (a < 0 || a > 1.6) return;
  if (o.smoke !== false) FX.emit(ctx, t, {
    t0: t0 + .14, seed: seed + 1, n: 9, x, y: y - S * .15, r: S * .45, angle: -Math.PI / 2, spread: 1.7, speed: [60 * U * sc, 210 * U * sc], drag: 1.2,
    gravity: -80 * U * sc, life: [.7, 1.15], size: [S * .22, S * .34], sol: k => .7 + .8 * easeOut(k), shape: 'puff',
    colors: ['#B9B0C2', '#A99FB5', '#CBC3D3'], outline: true, ink: '#6D6280', lw: 4 * U, shade: '#958AA3', fade: .5, pop: .1,
  });
  if (a < .32) { const k = a / .32, rr = S * (.4 + 1.7 * easeOut(k)); ellipse(ctx, x, y, rr, rr * (o.squash ?? 1)); ctx.lineWidth = 18 * U * sc * (1 - k) + 2 * U; ctx.strokeStyle = rgba('#FFFFFF', 1 - k); ctx.stroke(); }
  if (a < .16) {
    const q = a / .16; ctx.beginPath();
    for (let i = 0; i < 16; i++) { const an = i / 16 * TAU + _fx_h(seed, i, 7) * .3, r1 = S * (.7 + q * .9), r2 = r1 + S * (.5 + .4 * _fx_h(seed, i, 8)) * (1 - q); ctx.moveTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1); ctx.lineTo(x + Math.cos(an) * r2, y + Math.sin(an) * r2); }
    ctx.lineWidth = 7 * U * (1 - q) + U; ctx.strokeStyle = '#FFF3B0'; ctx.lineCap = 'round'; ctx.stroke();
  }
  FX.emit(ctx, t, { t0, seed: seed + 2, n: o.nDebris ?? 10, x, y, r: S * .2, angle: -Math.PI / 2, spread: 2.8, speed: [700 * U * sc, 1400 * U * sc], gravity: 2000 * U * sc, drag: .5, life: [.7, 1], size: [10 * U * sc, 18 * U * sc], spin: [5, 12], shape: 'cube', colors: o.debris ?? ['#7A6A7E', '#9C8A78', '#FF8A1F', '#5E5468'], outline: true, lw: 3 * U, fade: .25 });
  if (a < .55) {
    const grow = easeOut5(clamp(a / .1)), shrink = 1 - easeIn(clamp((a - .2) / .35)), R = S * (.32 + .68 * grow) * (.3 + .7 * shrink);
    const col = kf(a, [[0, '#FFFDE8'], [.05, '#FFE45C'], [.15, '#FFA21F'], [.28, '#F2552C'], [.48, '#8E7E95']], linear);
    const core = kf(a, [[0, '#FFFFFF'], [.08, '#FFF6B0'], [.2, '#FFD23C'], [.35, '#FF8A1F'], [.5, '#A89CB0']], linear);
    const P = [];
    for (let i = 0; i < 9; i++) { const an = i === 0 ? 0 : (i - 1) / 8 * TAU + _fx_h(seed, i, 1) * .6, d = i === 0 ? 0 : R * (.5 + .15 * _fx_h(seed, i, 2)); P.push([x + Math.cos(an) * d, y + Math.sin(an) * d - a * S * .5, R * (i === 0 ? .62 : .36 + .16 * _fx_h(seed, i, 3)) * (1 + .05 * Math.sin(a * 30 + i))]); }
    const pa = ctx.globalAlpha; ctx.globalAlpha = pa * (1 - easeIn(clamp((a - .38) / .17)));
    _fx_cloud(ctx, P, col, { ink: INK, lw: 5 * U, shade: darken(col, .15), gloss: false });
    circle(ctx, x, y - a * S * .5, R * .45 * (1 - clamp((a - .3) / .2))); ctx.fillStyle = core; ctx.fill();
    ctx.globalAlpha = pa;
  }
  FX.sparks(ctx, t, { t0, x, y, n: 22, seed: seed + 3, speed: [900 * U * sc, 1900 * U * sc], glow: false });
  if (o.flash !== false && a < .07) { circle(ctx, x, y, S * 1.5); ctx.fillStyle = rgba('#FFFFFF', 1 - a / .07); ctx.fill(); }
};
// FX.reward(ctx, t, o): floating "+100" with an icon: pops in 3 frames, rises, fades.
//   o {t0, x, y, text '+100', icon 'coin'|'hex'|'gem'|'cash'|'star'|'heart'|fn|null, col '#2EE38B', size 66U, rise 60U, dur .9, font}
FX.reward = function (ctx, t, o = {}) {
  const t0 = o.t0 ?? 0, a = t - t0, dur = o.dur ?? .9;
  if (a < 0 || a > dur) return;
  const s = o.size ?? 92 * U, sc = backOut(clamp(a / (3 / 30)), 3), y = (o.y ?? CY) - (o.rise ?? 60 * U) * easeOut(a / dur), x = o.x ?? CX;
  const al = 1 - smooth(inv(dur - .22, dur, a)), str = o.text ?? '+100', col = o.col ?? '#2EE38B';
  ctx.save(); ctx.globalAlpha *= al; ctx.translate(x, y); ctx.scale(sc, sc); ctx.rotate(o.tilt ?? -.06);
  ctx.font = `400 ${s}px "${o.font || LUCKY}"`; const tw = ctx.measureText(str).width, icon = o.icon === undefined ? 'coin' : o.icon;
  const iw = icon ? s * 1.05 : 0, x0 = -(tw + iw) / 2;
  if (icon) FX.icon(ctx, icon, x0 + iw * .42, -s * .02, s * (icon === 'cash' ? .48 : .44), { flip: Math.cos(a * 7) });
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = s * .26; ctx.strokeStyle = INK; ctx.strokeText(str, x0 + iw, s * .1);
  const g = ctx.createLinearGradient(0, -s * .4, 0, s * .45); g.addColorStop(0, lighten(col, .35)); g.addColorStop(1, darken(col, .12));
  ctx.fillStyle = g; ctx.fillText(str, x0 + iw, s * .06);
  ctx.restore();
  if (a < .3) { const q = a / .3; ctx.beginPath(); for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + .2, r1 = s * (.9 + .9 * q), r2 = r1 + s * .35 * (1 - q); ctx.moveTo(x + Math.cos(an) * r1 * 1.6, y + Math.sin(an) * r1); ctx.lineTo(x + Math.cos(an) * r2 * 1.6, y + Math.sin(an) * r2); } ctx.lineWidth = 4 * U * (1 - q) + U; ctx.strokeStyle = rgba('#FFFFFF', 1 - q); ctx.lineCap = 'round'; ctx.stroke(); }
};
// FX.coins(ctx, t, o): o.kind 'pop' (S4 signature: coin springs off a point, flips, ring + ticks + "+1"; o.tx,ty flies it to a counter)
//   | 'burst' (n coins spring out, arc down, bounce on o.floor) | 'rain' (area x0..x1 from the top, rate, dur)
//   | 'fly' (counter-fly: n icons fly from x,y to tx,ty staggered, pulse at the target)
//   o {t0, x, y, tx, ty, n, icon 'coin'|'hex'|'gem'|'cash'|'star'|'heart', size 26U, text '+1', col, stagger .05, flyDur .45, seed}
FX.coins = function (ctx, t, o = {}) {
  const kind = o.kind || 'burst', t0 = o.t0 ?? 0, a = t - t0, x = o.x ?? CX, y = o.y ?? CY, seed = o.seed ?? 51, icon = o.icon || 'coin', s = o.size ?? (o.kind === 'pop' ? 44 * U : 32 * U);
  if (a < 0) return;
  const shape = icon === 'coin' || icon === 'hex' || icon === 'gem' || icon === 'cash' ? icon : (c, r, col, P) => FX.icon(c, icon, 0, 0, r);
  if (kind === 'burst') return FX.emit(ctx, t, { t0, seed, n: o.n ?? 14, x, y, r: 10 * U, angle: -Math.PI / 2, spread: o.spread ?? 2.3, speed: [700 * U, 1400 * U], gravity: 2400 * U, drag: .4, life: [1, 1.4], size: [s * .85, s * 1.15], shape, colors: [o.col || '#3EC9FF'], floor: o.floor, bounce: .35, fade: .25, pop: .06, rot0: 0 });
  if (kind === 'rain') return FX.emit(ctx, t, { t0, dur: o.dur ?? Infinity, rate: o.rate ?? 22, seed, x0: o.x0 ?? 0, x1: o.x1 ?? W, y0: o.y0 ?? -60 * U, angle: Math.PI / 2, spread: .2, speed: [350 * U, 650 * U], gravity: 1100 * U, drag: .4, life: [1.4, 2], size: [s * .9, s * 1.3], shape, colors: [o.col || '#3EC9FF'], wobble: 12 * U, fade: .1, rot0: 0, spin: [-.4, .4] });
  if (kind === 'fly') {
    const n = o.n ?? 8, st = o.stagger ?? .05, fd = o.flyDur ?? .45, tx = o.tx ?? W * .85, ty = o.ty ?? H * .06;
    for (let i = 0; i < n; i++) {
      const la = a - i * st; if (la < 0) continue;
      const p = la / fd; if (p > 1) continue;
      const sx = x + (_fx_h(seed, i, 1) - .5) * 120 * U, sy = y + (_fx_h(seed, i, 2) - .5) * 80 * U;
      const cx = lerp(sx, tx, .5) + (_fx_h(seed, i, 3) - .5) * 500 * U, cy = Math.min(sy, ty) - 120 * U - _fx_h(seed, i, 4) * 200 * U;
      const e = easeIn(p) * .6 + ease(p) * .4, px = (1 - e) * (1 - e) * sx + 2 * (1 - e) * e * cx + e * e * tx, py = (1 - e) * (1 - e) * sy + 2 * (1 - e) * e * cy + e * e * ty;
      const r = s * backOut(clamp(la / .08)) * lerp(1.1, .65, p);
      if (icon === 'coin' || icon === 'hex') _fx_coin(ctx, px, py, r, Math.cos(la * 10 + i), icon === 'hex'); else FX.icon(ctx, icon, px, py, r);
    }
    const hit = t0 + fd;
    for (let i = 0; i < n; i++) { const ht = hit + i * st; if (t >= ht && t < ht + .3) FX.rings(ctx, t, { t0: ht, x: tx, y: ty, r0: s * .6, r1: s * 2.2, dur: .3, col: '#FFE45C', lw: 5 * U, sparkles: false }); }
    return;
  }
  // pop
  const up = o.rise ?? 190 * U, k = clamp(a / .14), hold = o.hold ?? .55;
  const flyT = o.tx !== undefined ? hold : Infinity, fd = o.flyDur ?? .35;
  FX.rings(ctx, t, { t0: t0 + .03, x, y: y - up, r0: s * .8, r1: s * 4.2, dur: .45, col: '#FFE45C', lw: 7 * U, ticks: true, seed });
  let px = x, py = y - up * backOut(k, 2.5), r = s * 1.5 * (.4 + .6 * backOut(clamp(a / .07), 2)), al = 1;
  if (a > flyT) { const p = clamp((a - flyT) / fd), e = easeIn(p); px = lerp(x, o.tx, e); py = lerp(y - up, o.ty, e) - Math.sin(Math.PI * p) * 80 * U; r *= lerp(1, .55, p); if (p >= 1) return; }
  else if (!isFinite(flyT)) al = 1 - smooth(inv(hold + .25, hold + .45, a));
  if (al <= 0) return;
  ctx.save(); ctx.globalAlpha *= al;
  if (a < .12) FX.glow(ctx, t, { x: px, y: py, r: r * 3, col: '#FFF3B0', alpha: .9 * (1 - a / .12) });
  if (icon === 'coin' || icon === 'hex') _fx_coin(ctx, px, py, r, Math.cos(Math.max(0, a - .12) * 9), icon === 'hex'); else FX.icon(ctx, icon, px, py, r);
  ctx.restore();
  if (o.text !== false && a < (isFinite(flyT) ? flyT : hold + .45)) FX.reward(ctx, t, { t0: t0 + .06, x: x + s * 3, y: y - up - s * .6, text: o.text ?? '+1', icon: null, col: o.col ?? '#2EE38B', size: s * 1.7, rise: 30 * U, dur: Math.min(.9, (isFinite(flyT) ? flyT : hold + .45) - .06) });
};
// FX.headOf(id, x, y, s) -> {x, y (head top), cy (head centre), s (head width), h (head height)} for a CP character standing at (x, y)
FX.headOf = function (id, x, y, s) {
  const m = (typeof CP !== 'undefined' && CP.metrics) ? CP.metrics(id, s) : { hY: -s * 2.6, hh: s * .92, u: s };
  return { x, y: y + m.hY, cy: y + m.hY + m.hh * .5, s: m.u, h: m.hh };
};
function _fx_txt(ctx, str, x, y, size, fill, lw, font = LUCKY, ink = INK) {
  ctx.font = `400 ${size}px "${font}"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.strokeText(str, x, y + size * .06);
  ctx.fillStyle = fill; ctx.fillText(str, x, y + size * .06);
}
// FX.symbol(ctx, t, o): emotion symbols over a head. o {kind, t0, x, y (head top centre), s (head width), dur, side (1 right/-1 left), col, seed}
//   kinds: heart, hearts, anger, sweat, question, exclaim, zzz, sparkles, bulb, music, tears, steam, dizzy, skull, shock
//   (use FX.headOf(id, x, y, s) for x, y, s). Each pops in over ~3 frames with overshoot, bobs, and fades in the last 0.18 s.
const _FX_SYMDUR = { heart: 1.2, hearts: 1.3, anger: 1, sweat: 1.1, question: 1, exclaim: .8, zzz: 2.4, sparkles: 1, bulb: 1, music: 1.8, tears: 1.4, steam: 1.3, dizzy: 1.5, skull: 1, shock: .45 };
FX.symbol = function (ctx, t, o = {}) {
  const kind = o.kind || 'heart', t0 = o.t0 ?? 0, a = t - t0, dur = o.dur ?? _FX_SYMDUR[kind] ?? 1;
  if (a < 0 || a > dur) return;
  const x = o.x ?? CX, y = o.y ?? CY * .6, s = o.s ?? 150 * U, sd = o.side ?? 1, seed = o.seed ?? 61;
  const pk = backOut(clamp(a / .12), 2.6), out = 1 - smooth(inv(dur - .18, dur, a)), bob = Math.sin(a * TAU * 1.5) * s * .03, lw = Math.max(3 * U, s * .028);
  ctx.save(); ctx.globalAlpha *= out;
  const at = (px, py, sc, rot, fn) => { ctx.save(); ctx.translate(px, py); ctx.rotate(rot || 0); ctx.scale(sc, sc); fn(); ctx.restore(); };
  switch (kind) {
    case 'heart': {
      const beat = 1 + .14 * Math.pow(Math.max(0, Math.sin(a * TAU * 2.2)), 6);
      at(x + sd * s * .64, y - s * .12 + bob, pk * beat, sd * .18, () => FX.icon(ctx, 'heart', 0, 0, s * .3, { col: o.col || '#FF4F7B' }));
      break;
    }
    case 'hearts': {
      for (let i = 0; i < 12; i++) {
        const side = i % 2 ? 1 : -1, d = a - Math.floor(i / 2) * (2 / 30); if (d < 0) continue;
        const hx = x + side * s * (.78 + .22 * _fx_h(seed, i, 1)) + (_fx_h(seed, i, 2) - .5) * s * .3, hy = y + s * (.25 + .5 * _fx_h(seed, i, 3)) - 40 * U * easeOut(d / dur) - Math.floor(i / 2) * s * .05;
        const r = s * (.09 + .08 * _fx_h(seed, i, 4)) * backOut(clamp(d / .12), 2.6);
        at(hx, hy, 1, (_fx_h(seed, i, 5) - .5) * .6, () => FX.icon(ctx, 'heart', 0, 0, r, { col: ['#FF4F7B', '#FF7AA8', '#FF3B5C'][i % 3] }));
      }
      break;
    }
    case 'anger': {
      const pul = pk * (1 + .12 * Math.sin(a * TAU * 3)), S = s * .2;
      at(x + sd * s * .42, y + s * .08, pul, .2, () => {
        ctx.beginPath();
        for (const [qx, qy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { ctx.moveTo(qx * S * .22, qy * S); ctx.quadraticCurveTo(qx * S * .22, qy * S * .22, qx * S, qy * S * .22); }
        ctx.lineCap = 'round'; ctx.lineWidth = S * .34 + lw * 2; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = S * .34; ctx.strokeStyle = o.col || '#FF3B5C'; ctx.stroke();
      });
      break;
    }
    case 'sweat': {
      const P = [[.6, .3, .13, 0], [-.62, .45, .08, .25], [.48, .05, .07, .4]];
      P.forEach(([dx, dy, r, d0], i) => {
        const d = a - d0; if (d < 0) return;
        const slide = s * .25 * easeIn(clamp(d / (dur - d0)));
        at(x + sd * dx * s, y + dy * s + slide, backOut(clamp(d / .12), 2.6), sd * dx > 0 ? .25 : -.25, () => { _fx_dropPath(ctx, 0, 0, s * r); fillStroke(ctx, o.col || '#6FD0FF', lw); ellipse(ctx, -s * r * .35, 0, s * r * .17, s * r * .32, .3); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill(); });
      });
      break;
    }
    case 'question': case 'exclaim': {
      const q = kind === 'question', sz = s * (q ? .62 : .66), wob = Math.sin(a * 7) * (q ? .14 : .06);
      at(x + sd * s * .58, y - s * .2 + bob, pk, sd * .16 + wob, () => {
        _fx_txt(ctx, q ? '?' : '!', 0, 0, sz, o.col || (q ? '#FFD23C' : '#FF3B5C'), sz * .2);
        if (!q && a < .4) { ctx.beginPath(); for (const an of [-2.4, -1.57, -.75]) { ctx.moveTo(Math.cos(an) * sz * .55, Math.sin(an) * sz * .6); ctx.lineTo(Math.cos(an) * sz * .8, Math.sin(an) * sz * .85); } ctx.lineWidth = lw * 1.6; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke(); }
      });
      break;
    }
    case 'zzz': {
      for (let i = 0; i < 6; i++) {
        const per = 1.2, d = a - i * .4; if (d < 0) continue; const f = d / per; if (f > 1) continue;
        const sz = s * (.32 + .2 * f), px = x + sd * s * (.45 + .45 * f) + Math.sin(f * 6) * s * .05, py = y - s * (.05 + .6 * f);
        ctx.save(); ctx.globalAlpha *= Math.min(1, f * 6) * (1 - smooth(inv(.7, 1, f)));
        at(px, py, backOut(clamp(d / .15), 2), sd * .25, () => _fx_txt(ctx, 'Z', 0, 0, sz, o.col || ['#B794FF', '#8FD3FF'][i % 2], sz * .22, TITLE));
        ctx.restore();
      }
      break;
    }
    case 'sparkles': {
      for (let i = 0; i < 6; i++) {
        const an = -Math.PI * (.1 + .8 * i / 5) + (_fx_h(seed, i, 1) - .5) * .4, rr = s * (.62 + .2 * _fx_h(seed, i, 2));
        const tw = Math.max(0, Math.sin((a - i * .07) * TAU * 1.6 + 1.2)) * clamp((a - i * .05) / .1);
        _fx_sparkPath(ctx, x + Math.cos(an) * rr, y + s * .35 + Math.sin(an) * rr, s * (.14 + .07 * _fx_h(seed, i, 3)) * tw); fillStroke(ctx, i % 2 ? '#FFFFFF' : '#FFE45C', lw * .8);
      }
      break;
    }
    case 'bulb': {
      const px = x + sd * s * .1, py = y - s * .4 + bob, glow = .6 + .4 * Math.sin(a * 14);
      FX.glow(ctx, t, { x: px, y: py, r: s * .7 * pk, col: '#FFF08A', alpha: .7 * glow });
      at(px, py, pk, sd * .1, () => {
        rrect(ctx, -s * .1, s * .14, s * .2, s * .16, s * .04); fillStroke(ctx, '#B9C3D3', lw);
        circle(ctx, 0, -s * .04, s * .22); fillStroke(ctx, '#FFE45C', lw);
        ellipse(ctx, -s * .08, -s * .12, s * .06, s * .04, -.6); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.beginPath(); for (let i = 0; i < 7; i++) { const an = -Math.PI + i / 6 * Math.PI, r1 = s * .32, r2 = s * (.42 + .06 * glow); ctx.moveTo(Math.cos(an) * r1, -s * .04 + Math.sin(an) * r1); ctx.lineTo(Math.cos(an) * r2, -s * .04 + Math.sin(an) * r2); }
        ctx.lineWidth = lw * 1.4; ctx.strokeStyle = '#FFB81C'; ctx.lineCap = 'round'; ctx.stroke();
      });
      break;
    }
    case 'music': {
      for (let i = 0; i < 5; i++) {
        const d = a - i * .3; if (d < 0) continue; const f = d / 1.1; if (f > 1) continue;
        ctx.save(); ctx.globalAlpha *= 1 - smooth(inv(.65, 1, f));
        _fx_note(ctx, x + sd * s * (.5 + .4 * f) + Math.sin(f * 7 + i) * s * .08, y + s * (.1 - .7 * f), s * .16 * backOut(clamp(d / .12), 2), ['#FF3DA5', '#2F6BFF', '#22C46E', '#8B4DFF'][i % 4], lw, i % 2);
        ctx.restore();
      }
      break;
    }
    case 'tears': {
      const grow = easeOut(clamp(a / .2));
      for (const e of [-1, 1]) {
        const ex = x + e * s * .2, ey = y + s * .55, vx = e * s * 2.1, vy = -s * 1.6, g = s * 9, T = .42 * grow;
        const pt = u => [ex + vx * u, ey + vy * u + .5 * g * u * u];
        ctx.beginPath(); for (let j = 0; j <= 14; j++) { const p = pt(T * j / 14); j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.lineWidth = s * .09 + lw * 2; ctx.strokeStyle = INK; ctx.stroke();
        ctx.lineWidth = s * .09; ctx.strokeStyle = o.col || '#5CC8FF'; ctx.stroke();
        ctx.beginPath(); for (let j = 1; j <= 6; j++) { const p = pt(T * j / 14); j > 1 ? ctx.lineTo(p[0] - e * s * .012, p[1] - s * .015) : ctx.moveTo(p[0] - e * s * .012, p[1] - s * .015); }
        ctx.lineWidth = s * .025; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
        if (grow >= 1) for (let j = 0; j < 3; j++) { const ph = (a * 2.2 + j / 3) % 1, p = pt(T), dx = e * s * (.1 + .25 * ph) * (j - 1 + 1.5), dy = -s * .35 * Math.sin(Math.PI * ph); ctx.save(); ctx.globalAlpha *= 1 - ph; circle(ctx, p[0] + dx * .5, p[1] + dy, s * .035); fillStroke(ctx, o.col || '#5CC8FF', lw * .7); ctx.restore(); }
      }
      break;
    }
    case 'steam': {
      for (const e of [-1, 1]) FX.smoke(ctx, t, { t0, dur: dur - .3, rate: 9, seed: seed + e, x: x + e * s * .55, y: y + s * .5, r: s * .05, angle: -Math.PI / 2 + e * .5, spread: .4, speed: [s * 1.2, s * 2], gravity: -s * .6, life: [.45, .7], size: [s * .11, s * .18], sol: k => .6 + 1.4 * k, col: '#FFFFFF' });
      break;
    }
    case 'dizzy': {
      const n = 4, cy = y - s * .06;
      for (let i = 0; i < n; i++) {
        const an = a * TAU * .9 + i / n * TAU, dep = Math.sin(an), r = s * .12 * (1 + .25 * dep) * pk;
        ctx.save(); ctx.globalAlpha *= .65 + .35 * (dep + 1) / 2;
        _fx_starPath(ctx, x + Math.cos(an) * s * .6, cy + dep * s * .16, r, r * .46, 5, a * 3 + i); fillStroke(ctx, '#FFD23C', lw * .8);
        ctx.restore();
      }
      break;
    }
    case 'skull': {
      at(x + sd * s * .5, y - s * .25 + bob, pk, sd * .12, () => {
        const S = s * .3; rrect(ctx, -S * .5, S * .45, S, S * .55, S * .15); fillStroke(ctx, '#F4F0F7', lw);
        circle(ctx, 0, 0, S * .78); fillStroke(ctx, '#F4F0F7', lw); rrect(ctx, -S * .4, S * .35, S * .8, S * .3, S * .1); ctx.fillStyle = '#F4F0F7'; ctx.fill();
        for (const e of [-1, 1]) { ellipse(ctx, e * S * .3, S * .02, S * .2, S * .24); ctx.fillStyle = INK; ctx.fill(); }
        ctx.beginPath(); for (const e of [-.2, 0, .2]) { ctx.moveTo(e * S, S * .62); ctx.lineTo(e * S, S * .92); } ctx.lineWidth = lw * .8; ctx.strokeStyle = INK; ctx.stroke();
      });
      break;
    }
    case 'shock': {
      const step = Math.floor(a * 15);
      ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const an = -Math.PI * (.08 + .84 * i / 8), j = .85 + .3 * _fx_h(seed, i, step), r1 = s * .72 * (1 + .05 * pk), r2 = r1 + s * .32 * j * pk;
        ctx.moveTo(x + Math.cos(an) * r1, y + s * .42 + Math.sin(an) * r1); ctx.lineTo(x + Math.cos(an) * r2, y + s * .42 + Math.sin(an) * r2);
      }
      ctx.lineWidth = s * .035; ctx.strokeStyle = o.col || INK; ctx.lineCap = 'round'; ctx.stroke();
      break;
    }
  }
  ctx.restore();
};
// FX.speedLines(ctx, t, o): animated anime lines. o {kind 'radial'|'parallel', x, y (focus), n, inner (clear radius), col, alpha,
//   bg (fill behind), angle (parallel direction, rad), speed (parallel scroll px/s), w (thickness), fps 15 (flicker), seed}
FX.speedLines = function (ctx, t, o = {}) {
  const kind = o.kind || 'radial', col = o.col ?? '#FFFFFF', seed = o.seed ?? 71, step = Math.floor(t * (o.fps ?? 15));
  const pa = ctx.globalAlpha; ctx.globalAlpha = pa * (o.alpha ?? .9);
  if (o.bg) { ctx.fillStyle = o.bg; ctx.fillRect(-W, -H, W * 3, H * 3); }
  ctx.fillStyle = col;
  if (kind === 'radial') {
    const x = o.x ?? CX, y = o.y ?? CY, n = o.n ?? 64, inner = o.inner ?? Math.min(W, H) * .34, R = Math.hypot(W, H) * 1.1, w = o.w ?? 1;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const an = (i + (_fx_h(seed, i, step) - .5) * .8) / n * TAU, ri = inner * (1 + .45 * _fx_h(seed, i, step + 1)), hw = TAU / n * .32 * w * (.4 + _fx_h(seed, i, 2) * .9);
      ctx.moveTo(x + Math.cos(an) * ri, y + Math.sin(an) * ri);
      ctx.lineTo(x + Math.cos(an - hw) * R, y + Math.sin(an - hw) * R); ctx.lineTo(x + Math.cos(an + hw) * R, y + Math.sin(an + hw) * R); ctx.closePath();
    }
    ctx.fill();
  } else {
    const an = o.angle ?? 0, n = o.n ?? 26, sp = o.speed ?? 2600 * U, D = Math.hypot(W, H), w = (o.w ?? 7) * U;
    ctx.save(); ctx.translate(o.x ?? CX, o.y ?? CY); ctx.rotate(an);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const ly = (_fx_h(seed, i, 1) - .5) * D, len = D * (.12 + .3 * _fx_h(seed, i, 2)), th = w * (.4 + _fx_h(seed, i, 3));
      if (o.inner && Math.abs(ly) < o.inner) continue;
      const span = D + len, lx = ((t * sp * (.7 + .6 * _fx_h(seed, i, 4)) + _fx_h(seed, i, 5) * span) % span) - span / 2 - len / 2;
      ctx.moveTo(-lx - len, ly); ctx.quadraticCurveTo(-lx - len / 2, ly - th, -lx, ly); ctx.quadraticCurveTo(-lx - len / 2, ly + th, -lx - len, ly);
    }
    ctx.fill(); ctx.restore();
  }
  ctx.globalAlpha = pa;
};
// FX.sunburst(ctx, t, o): rotating radial rays for hype moments. o {x, y, n 18, col (rays), bg (fill behind), speed .35 rad/s,
//   alpha, disc (centre glow colour), t0 (pops in from t0)}
FX.sunburst = function (ctx, t, o = {}) {
  const x = o.x ?? CX, y = o.y ?? CY, n = o.n ?? 18, R = o.r ?? Math.hypot(W, H), rot = t * (o.speed ?? .35);
  const k = o.t0 !== undefined ? easeOut(clamp((t - o.t0) / .2)) : 1; if (k <= 0) return;
  const pa = ctx.globalAlpha; ctx.globalAlpha = pa * (o.alpha ?? 1) * k;
  if (o.bg) { ctx.fillStyle = o.bg; ctx.fillRect(-W, -H, W * 3, H * 3); }
  ctx.beginPath();
  for (let i = 0; i < n; i++) { const a0 = rot + i / n * TAU, a1 = a0 + TAU / n * .5; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a0) * R, y + Math.sin(a0) * R); ctx.lineTo(x + Math.cos(a1) * R, y + Math.sin(a1) * R); ctx.closePath(); }
  ctx.fillStyle = o.col ?? 'rgba(255,255,255,.35)'; ctx.fill();
  if (o.disc !== false) FX.glow(ctx, t, { x, y, r: Math.min(W, H) * .32 * k, col: o.disc || '#FFFFFF', alpha: .55 });
  ctx.globalAlpha = pa;
};
// FX.impactStar(ctx, t, o): the hit marker after an impact: spiky starburst + double ellipse shock rings + radial ticks (~0.5 s).
//   o {t0, x, y, r 120U, col '#FFF4C2', ink '#E0303A', rings true, squash .45, dur .5, seed}
FX.impactStar = function (ctx, t, o = {}) {
  const t0 = o.t0 ?? 0, a = t - t0, dur = o.dur ?? .5, x = o.x ?? CX, y = o.y ?? CY, r = o.r ?? 120 * U, seed = o.seed ?? 81;
  if (a < 0 || a > dur + .2) return;
  if (o.rings !== false) FX.rings(ctx, t, { t0, x, y, r0: r * .6, r1: r * 3.4, n: 2, gap: .06, dur: dur + .15, col: [o.ringCol || '#FFFFFF', o.ink || '#E0303A'], lw: 9 * U, squash: o.squash ?? .45, sparkles: false });
  if (a > dur) return;
  const sc = a < 1 / 30 ? 1.3 : lerp(1.15, 1, easeOut(clamp(a / .15))), q = clamp((a - (dur - .14)) / .14), step = Math.floor(a * 15);
  ctx.save(); ctx.globalAlpha *= 1 - q * q;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) { const an = i / 12 * TAU + .2, r1 = r * 1.15 * sc, r2 = r1 + r * (.35 + .25 * _fx_h(seed, i, step)) * (1 - a / dur); ctx.moveTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1); ctx.lineTo(x + Math.cos(an) * r2, y + Math.sin(an) * r2); }
  ctx.lineWidth = 6 * U; ctx.strokeStyle = o.tickCol || '#FFFFFF'; ctx.lineCap = 'round'; ctx.stroke();
  _fx_burstPath(ctx, x, y, r * sc * (1 - .3 * q), r * sc * (1 - .3 * q), 11, seed, .42, .1);
  fillStroke(ctx, o.col || '#FFF4C2', 6 * U, o.ink || '#E0303A');
  _fx_burstPath(ctx, x, y, r * .5 * sc, r * .5 * sc, 11, seed + 1, .35, .1); ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.restore();
};
// FX.impactFrame(ctx, t, o): 1-3 frame high-contrast impact frame, drawn full screen (ignores the transform). Returns true while active.
//   o {t0, dur 3f, kind 'burst' (flat colour + sunburst, L5) | 'flat' | 'invert' (silhouette of o.draw on alternating white/ink with a radial burst),
//      x, y (screen focus), col '#FF4D6A', col2 '#FF8A9B', draw (ctx => draws the subject with the caller's transform)}
FX.impactFrame = function (ctx, t, o = {}) {
  const t0 = o.t0 ?? 0, a = t - t0, dur = o.dur ?? 3 / 30;
  if (a < 0 || a >= dur) return false;
  const kind = o.kind || 'burst', x = o.x ?? CX, y = o.y ?? CY, M = ctx.getTransform();
  const sil = kind === 'invert' && o.draw ? _fx_render('fxImpact', ctx, o.draw) : null;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (kind === 'flat') { ctx.fillStyle = o.col || '#FFFFFF'; ctx.fillRect(0, 0, W, H); }
  else if (kind === 'burst') {
    ctx.fillStyle = o.col || '#FF4D6A'; ctx.fillRect(0, 0, W, H);
    FX.sunburst(ctx, t0, { x, y, n: 20, col: o.col2 || '#FF8A9B', speed: 0, disc: false });
    circle(ctx, x, y, Math.min(W, H) * .16); ctx.fillStyle = rgba(o.col2 || '#FF8A9B', .9); ctx.fill();
  } else {
    const inv_ = Math.floor(a * FPS) % 2 === 1, bg = inv_ ? INK : '#FFFFFF', fg = inv_ ? '#FFFFFF' : INK;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    FX.speedLines(ctx, t0, { kind: 'radial', x, y, n: 46, inner: Math.min(W, H) * .12, col: fg, alpha: 1, w: 1.4, seed: 5 });
    if (sil) { const sc = sil.getContext('2d'); sc.globalCompositeOperation = 'source-in'; sc.fillStyle = fg; sc.fillRect(0, 0, W, H); sc.globalCompositeOperation = 'source-over'; ctx.drawImage(sil, 0, 0); }
  }
  ctx.restore(); ctx.setTransform(M);
  return true;
};
// FX.word(ctx, t, o): comic sound-effect word ("BONK!", "POOF!", "WHOOSH", "SPLAT!") in heavy outlined Luckiest Guy.
//   o {text, t0, x, y, size 130U, style 'yellow'|'red'|'blue'|'pink'|'white'|'green'|'orange' or col, ink, tilt (rad, -.14),
//      hold .5, dur (total), burst false|true (white spiky tag behind) | colour, shake 1, italic .14, seed}
//   Pops in 3 frames with ~25 % overshoot, shakes for 0.25 s, holds, then ghosts out (scale up + fade) over 4 frames.
const _FX_WSTYLE = { yellow: ['#FFF16A', '#FFB41C'], red: ['#FF6B6B', '#D61F3A'], blue: ['#8CE8FF', '#1F9BFF'], pink: ['#FFA6D5', '#FF3DA5'], white: ['#FFFFFF', '#DDE3F0'], green: ['#A6FF7A', '#22C46E'], orange: ['#FFCB4D', '#FF6A1A'], purple: ['#D2B6FF', '#8B4DFF'] };
FX.word = function (ctx, t, o = {}) {
  const t0 = o.t0 ?? 0, a = t - t0, tin = 3 / 30, hold = o.hold ?? .5, tout = 4 / 30, dur = o.dur ?? tin + hold + tout;
  if (a < 0 || a > dur) return;
  const str = String(o.text ?? 'BONK!'), size = o.size ?? 130 * U, ink = o.ink || INK, seed = o.seed ?? (str.length * 7 + 3);
  const sty = o.col ? [lighten(o.col, .35), o.col] : (_FX_WSTYLE[o.style || 'yellow'] || _FX_WSTYLE.yellow);
  const q = clamp((a - (dur - tout)) / tout);
  let sc = a < tin ? backOut(a / tin, 3.2) : 1 + .04 * (a - tin);
  sc *= 1 + .25 * q;
  const sh = (o.shake ?? 1) * size * .06 * Math.max(0, 1 - a / .25), st = Math.floor(a * 30);
  const x = (o.x ?? CX) + (_fx_h(seed, 1, st) - .5) * sh * 2, y = (o.y ?? CY) + (_fx_h(seed, 2, st) - .5) * sh * 2;
  ctx.save(); ctx.globalAlpha *= 1 - q; ctx.translate(x, y); ctx.rotate(o.tilt ?? -.14); ctx.scale(sc, sc);
  ctx.font = `400 ${size}px "${o.font || LUCKY}"`;
  const ws = [...str].map(c => ctx.measureText(c).width * .96), tw = ws.reduce((p, c) => p + c, 0);
  if (o.burst) {
    _fx_burstPath(ctx, 0, size * .02, tw * .64 + size * .5, size * .95, 15, seed, .3, .2);
    fillStroke(ctx, typeof o.burst === 'string' ? o.burst : '#FFFFFF', Math.max(5 * U, size * .05), ink);
  }
  ctx.transform(1, 0, -(o.italic ?? .14), 1, 0, 0);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const L = []; let cx_ = -tw / 2;
  [...str].forEach((c, i) => { L.push([c, cx_, (_fx_h(seed, i, 5) - .5) * size * .1, (_fx_h(seed, i, 6) - .5) * .14]); cx_ += ws[i]; });
  const each = fn => L.forEach(([c, lx, ly, lr]) => { ctx.save(); ctx.translate(lx + ws[0] * 0, ly); ctx.rotate(lr); fn(c); ctx.restore(); });
  ctx.strokeStyle = ink; ctx.lineWidth = size * .22;
  each(c => ctx.strokeText(c, 0, size * .1));
  each(c => ctx.strokeText(c, 0, size * .03));
  const g = ctx.createLinearGradient(0, -size * .42, 0, size * .4); g.addColorStop(0, sty[0]); g.addColorStop(1, sty[1]);
  ctx.fillStyle = g; each(c => ctx.fillText(c, 0, size * .03));
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.save(); ctx.beginPath(); ctx.rect(-tw, -size * .45, tw * 2, size * .2); ctx.clip(); each(c => ctx.fillText(c, 0, size * .03)); ctx.restore();
  ctx.restore();
};
// FX.trail(ctx, t, o): motion trail for a moving object. o {path: tt => [x, y], draw: (ctx, x, y, tt, j) => {...} (afterimages),
//   kind 'ghost'|'streak'|'lines'|'all', n 5 ghosts, gap .035 s, len .18 s (streak), w 60U, col '#FFFFFF', alpha .55, tint (ghost colour)}
FX.trail = function (ctx, t, o = {}) {
  const kind = o.kind || (o.draw ? 'ghost' : 'streak'), path = o.path; if (!path) return;
  const col = o.col ?? '#FFFFFF', w = o.w ?? 60 * U, len = o.len ?? .18, N = 14;
  if (kind === 'streak' || kind === 'all') {
    const P = []; for (let j = 0; j <= N; j++) P.push(path(t - len * (1 - j / N)));
    const L = [], R = [];
    for (let j = 0; j <= N; j++) {
      const p = P[j], q = P[Math.min(N, j + 1)], r = P[Math.max(0, j - 1)], dx = q[0] - r[0], dy = q[1] - r[1], m = Math.hypot(dx, dy) || 1, hw = w * .5 * Math.pow(j / N, .8);
      L.push([p[0] - dy / m * hw, p[1] + dx / m * hw]); R.push([p[0] + dy / m * hw, p[1] - dx / m * hw]);
    }
    ctx.save(); ctx.globalAlpha *= o.alpha ?? .55; pathPts(ctx, L.concat(R.reverse())); ctx.fillStyle = col; ctx.fill(); ctx.restore();
  }
  if (kind === 'lines' || kind === 'all') {
    const p = path(t), q = path(t - .02), dx = p[0] - q[0], dy = p[1] - q[1], m = Math.hypot(dx, dy); if (m > .5) {
      const ux = dx / m, uy = dy / m; ctx.beginPath();
      for (let i = 0; i < 4; i++) { const off = (i - 1.5) * w * .38, l0 = w * (.7 + .3 * (i % 2)), l1 = l0 + w * (1.4 + .8 * _fx_h(7, i, Math.floor(t * 15))); ctx.moveTo(p[0] - ux * l0 - uy * off, p[1] - uy * l0 + ux * off); ctx.lineTo(p[0] - ux * l1 - uy * off, p[1] - uy * l1 + ux * off); }
      ctx.lineWidth = o.lw ?? 6 * U; ctx.strokeStyle = o.lineCol ?? col; ctx.lineCap = 'round'; ctx.stroke();
    }
  }
  if ((kind === 'ghost' || kind === 'all') && o.draw) {
    const n = o.n ?? 5, gap = o.gap ?? .035, M = ctx.getTransform();
    layer(ctx, { alpha: o.alpha ?? .55, post: o.tint ? lc => { lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalCompositeOperation = 'source-atop'; lc.globalAlpha = o.tintK ?? .55; lc.fillStyle = o.tint; lc.fillRect(0, 0, W, H); } : null }, lc => {
      lc.setTransform(M);
      for (let j = n; j >= 1; j--) { const tt = t - j * gap, p = path(tt); lc.globalAlpha = Math.pow(1 - j / (n + 1), 1.3); o.draw(lc, p[0], p[1], tt, j); }
    });
  }
};
// FX.shatter(ctx, t, t0, drawFn, o): the "death" unit. Before t0 draws drawFn normally; from t0 the drawing is cut into ~6 blocks
//   (head, torso, arms, legs) that fly apart, tumble, land on the floor and fade.
//   o {box [x0, y0, x1, y1] (region in the caller's coordinates) | id, x, y (feet), s (CP character), layout 'body'|'grid',
//      floor (caller y, default box bottom), power 1, life 1.2, ring true, cubes true, colors (for small cubes), seed}
const _FX_BODY = [[0, 0, 1, .38], [.2, .38, .8, .7], [0, .36, .22, .72], [.78, .36, 1, .72], [.18, .7, .5, 1], [.5, .7, .82, 1]];
FX.shatter = function (ctx, t, t0, drawFn, o = {}) {
  if (t < t0) { drawFn(ctx); return; }
  const a = t - t0, life = o.life ?? 1.2, seed = o.seed ?? 91;
  if (a > life) return;
  let box = o.box;
  if (!box) {
    const id = o.id || 'pip', s = o.s ?? S0, x = o.x ?? CX, y = o.y ?? FLOOR;
    const h = typeof CP !== 'undefined' ? CP.totalHeight(id, s) : s * 3, hw = typeof CP !== 'undefined' ? CP.halfWidth(id, s, o.pose) : s * .7;
    box = [x - hw, y - h, x + hw, y + 4 * U];
  }
  const M = ctx.getTransform(), B = _fx_render('fxShatter', ctx, drawFn);
  const tp = (px, py) => [M.a * px + M.c * py + M.e, M.b * px + M.d * py + M.f], sc = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)) || 1;
  const p0 = tp(box[0], box[1]), p1 = tp(box[2], box[3]);
  const X0 = Math.min(p0[0], p1[0]), Y0 = Math.min(p0[1], p1[1]), BW = Math.abs(p1[0] - p0[0]), BH = Math.abs(p1[1] - p0[1]);
  const floor = o.floor !== undefined ? tp(0, o.floor)[1] : Y0 + BH, cx = X0 + BW / 2, cy = Y0 + BH * .45, pw = o.power ?? 1;
  const layout = o.layout === 'grid' ? [0, 1, 2].flatMap(r => [0, 1].map(c => [c / 2, r / 3, (c + 1) / 2, (r + 1) / 3])) : _FX_BODY;
  const g = 2600 * U * sc, ka = Math.max(.2, life - .25);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (o.ring !== false) FX.rings(ctx, t, { t0, x: cx, y: cy, r0: BW * .3, r1: BW * 1.3, dur: .35, col: '#FFFFFF', lw: 10 * U, sparkles: true, seed });
  layout.forEach((r, i) => {
    const sx = X0 + r[0] * BW, sy = Y0 + r[1] * BH, sw = (r[2] - r[0]) * BW, sh = (r[3] - r[1]) * BH;
    const px0 = sx + sw / 2, py0 = sy + sh / 2, dx = px0 - cx, dy = py0 - cy, m = Math.hypot(dx, dy) || 1;
    const sp = pw * sc * (420 + 380 * _fx_h(seed, i, 1)) * U;
    const vx = dx / m * sp + (_fx_h(seed, i, 2) - .5) * 260 * U * sc + (o.dir ?? 0) * 200 * U * sc, vy = -sp * (.55 + .6 * _fx_h(seed, i, 3)) + dy / m * sp * .3;
    const spin = (_fx_h(seed, i, 4) - .5) * 16, fl = floor - sh * .42;
    let x = px0 + vx * a, y = py0 + vy * a + .5 * g * a * a, rot = spin * a;
    if (y > fl) {
      const disc = vy * vy + 2 * g * (fl - py0), th = disc > 0 ? (-vy + Math.sqrt(disc)) / g : a;
      const a2 = a - th, vh = vy + g * th, vb = -vh * .28, yb = vb * a2 + .5 * g * a2 * a2;
      y = Math.min(fl, fl + yb); x = px0 + vx * th + vx * (1 - Math.exp(-6 * a2)) / 6;
      const r0 = spin * th, snap = Math.round(r0 / (Math.PI / 2)) * Math.PI / 2; rot = lerp(r0, snap, easeOut(clamp(a2 / .12)));
    }
    ctx.globalAlpha = 1 - smooth(inv(ka, life, a));
    ctx.setTransform(1, 0, 0, 1, x, y); ctx.rotate(rot);
    ctx.drawImage(B, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
  if (o.cubes !== false) FX.emit(ctx, t, { t0, seed: seed + 5, n: 10, x: cx, y: cy, r: BW * .3, angle: -Math.PI / 2, spread: 2.6, speed: [500 * U * sc, 1000 * U * sc], gravity: g, life: [.4, .7], size: [6 * U * sc, 10 * U * sc], shape: 'cube', colors: o.colors || ['#FFFFFF', '#E9E3F2'], outline: true, lw: 2.5 * U, spin: [6, 12], floor, bounce: .3 });
  if (a < .1) FX.glow(ctx, t, { x: cx, y: cy, r: BW * 1.1, col: '#FFFFFF', alpha: .8 * (1 - a / .1) });
  ctx.restore(); ctx.setTransform(M);
};
// FX.respawnBeam(ctx, t, o): light beam that respawns a character: beam in (3 f), avatar fades in white -> colour (.12-.42 s),
//   sparkles, pad rings, beam fades out (.55-.8 s). Draws the character via o.draw(ctx) and keeps drawing it after the beam.
//   o {t0, x, y (feet), w (beam width 230U), h (beam height, default to the top of the frame), col '#8FF3FF', draw, dur .8, seed}
FX.respawnBeam = function (ctx, t, o = {}) {
  const t0 = o.t0 ?? 0, a = t - t0, dur = o.dur ?? .8, x = o.x ?? CX, y = o.y ?? FLOOR, w = o.w ?? 360 * U, col = o.col ?? '#8FF3FF', seed = o.seed ?? 101;
  if (a < 0) return;
  const top = y - (o.h ?? Math.max(H, W) * 1.5);
  const bIn = easeOut(clamp(a / .1)), bOut = 1 - smooth(inv(dur * .68, dur, a)), bk = bIn * bOut, bw = w * (.35 + .65 * bIn) * (1 - .5 * (1 - bOut));
  if (a < dur) {
    FX.rings(ctx, t, { t0: t0 + .05, x, y, r0: w * .35, r1: w * 1.1, n: 3, gap: .16, dur: .5, col: [col, '#FFFFFF'], lw: 7 * U, squash: .26, sparkles: false });
    ellipse(ctx, x, y, w * .62, w * .16); ctx.fillStyle = rgba(col, .45 * bk); ctx.fill();
    const g = ctx.createLinearGradient(x - bw / 2, 0, x + bw / 2, 0);
    g.addColorStop(0, rgba(col, 0)); g.addColorStop(.2, rgba(col, .45 * bk)); g.addColorStop(.5, rgba('#FFFFFF', .85 * bk)); g.addColorStop(.8, rgba(col, .45 * bk)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - bw * .42, top); ctx.lineTo(x + bw * .42, top); ctx.lineTo(x + bw / 2, y); ctx.ellipse(x, y, bw / 2, bw * .13, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
  }
  if (o.draw) {
    const k = smooth(clamp((a - .12) / .3));
    if (k >= 1) o.draw(ctx);
    else if (k > 0) {
      const M = ctx.getTransform();
      layer(ctx, { alpha: k }, lc => { lc.setTransform(M); o.draw(lc); });
      layer(ctx, { alpha: .9 * (1 - k) * Math.min(1, k * 4), tint: '#FFFFFF' }, lc => { lc.setTransform(M); o.draw(lc); });
    }
  }
  if (a < dur) {
    const hh = Math.min(y - top, 700 * U);
    FX.emit(ctx, t, { t0: t0 + .1, dur: dur * .6, rate: 26, seed, x0: x - w * .55, x1: x + w * .55, y0: y - hh, y1: y - 30 * U, angle: -Math.PI / 2, spread: .4, speed: [40 * U, 140 * U], life: [.25, .45], size: [10 * U, 20 * U], sol: k => Math.sin(Math.PI * k), shape: 'spark', colors: ['#FFFFFF', '#FFF3A0', '#BFF6FF'], outline: true, lw: 2.5 * U, ink: '#4FA9C0', fade: 0 });
  }
};
// RGB split of a W x H source into a scratch canvas: red shifted right by d, green+blue shifted left by d * .6
function _fx_rgbSplit(src, d, filter, dy = 0) {
  const R = _fx_buf('fxR'), G = _fx_buf('fxG'), O = _fx_buf('fxO');
  for (const [cv, col] of [[R, '#FF0000'], [G, '#00FFFF']]) {
    const c = cv.getContext('2d'); if (filter) c.filter = filter; c.drawImage(src, 0, 0); c.filter = 'none';
    c.globalCompositeOperation = 'multiply'; c.fillStyle = col; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
  }
  const c = O.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighter';
  c.drawImage(R, d, dy); c.drawImage(R, d - W, dy); c.drawImage(G, -d * .6, 0); c.drawImage(G, W - d * .6, 0); c.globalCompositeOperation = 'source-over';
  return O;
}
// FX.rewind(ctx, t, k, o): VHS rewind look over the frame already drawn on ctx: desaturate, lifted blacks, RGB split, scanlines,
//   a rolling tracking-noise band, white dropout streaks, vignette and a "◀◀ REWIND" label top-left. k 0..1 = strength.
//   o {label 'REWIND' | false, sat .55, split 6U}
FX.rewind = function (ctx, t, k, o = {}) {
  if (k <= 0) return;
  const F = _fx_buf('fxRwSrc'); F.getContext('2d').drawImage(ctx.canvas, 0, 0);
  const st = Math.floor(t * 30), seed = 111, jy = (_fx_h(seed, 0, st) - .5) * 6 * U * k;
  const S = _fx_rgbSplit(F, (o.split ?? 6 * U) * k, `saturate(${1 - (1 - (o.sat ?? .55)) * k}) contrast(${1 - .1 * k}) brightness(${1 + .05 * k})`, jy);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  ctx.globalAlpha = k; ctx.drawImage(S, 0, 0); ctx.globalAlpha = 1;
  ctx.fillStyle = rgba('#2B2350', .18 * k); ctx.globalCompositeOperation = 'lighten'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  // rolling tracking band: shifted slices + noise
  const bh = H * .07, by = ((t * .55 + .2) % 1.25 - .12) * H;
  for (let i = 0; i < 6; i++) { const sy = by + i * bh / 6, dx = (_fx_h(seed, i + 10, st) - .5) * 60 * U * k; ctx.drawImage(S, 0, sy, W, bh / 6 + 1, dx, sy, W, bh / 6 + 1); }
  ctx.fillStyle = rgba('#FFFFFF', .1 * k); ctx.fillRect(0, by, W, bh);
  ctx.fillStyle = rgba('#FFFFFF', .7 * k);
  for (let i = 0; i < 60; i++) { const nx = _fx_h(seed, i, st + 3) * W, ny = by + _fx_h(seed, i, st + 4) * bh, nl = (6 + 40 * _fx_h(seed, i, st + 5)) * U; ctx.fillRect(nx, ny, nl, 2 * U); }
  // dropout streaks across the frame
  for (let i = 0; i < 9; i++) { const ny = _fx_h(seed, i, st + 7) * H, nx = _fx_h(seed, i, st + 8) * W, nl = (60 + 340 * _fx_h(seed, i, st + 9)) * U; ctx.fillStyle = rgba('#FFFFFF', (.25 + .4 * _fx_h(seed, i, st + 6)) * k); ctx.fillRect(nx - nl / 2, ny, nl, (1.5 + 2 * _fx_h(seed, i, 2)) * U); }
  // scanlines
  ctx.fillStyle = rgba('#140C24', .16 * k);
  ctx.beginPath(); for (let yy = 0; yy < H; yy += 6 * U) ctx.rect(0, yy, W, 2 * U); ctx.fill();
  const vg = ctx.createRadialGradient(CX, CY, Math.min(W, H) * .35, CX, CY, Math.hypot(W, H) * .6); vg.addColorStop(0, 'rgba(10,5,30,0)'); vg.addColorStop(1, rgba('#0A051E', .5 * k));
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (o.label !== false) {
    const s = 60 * U, lx = W * .055, ly = (FORMAT === 'long' ? H * .08 : H * .055);
    ctx.globalAlpha = k;
    const lab = (dx, col) => {
      ctx.fillStyle = col;
      for (const ox of [0, s * .62]) { ctx.beginPath(); ctx.moveTo(lx + dx + ox, ly); ctx.lineTo(lx + dx + ox + s * .62, ly - s * .38); ctx.lineTo(lx + dx + ox + s * .62, ly + s * .38); ctx.closePath(); ctx.fill(); }
      ctx.font = `700 ${s}px "${FONT}"`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(o.label || 'REWIND', lx + dx + s * 1.6, ly + s * .04);
    };
    ctx.globalAlpha = k * .7; lab(-3 * U, '#FF3B6B'); lab(3 * U, '#3BE8FF'); ctx.globalAlpha = k; lab(0, '#FFFFFF');
  }
  ctx.restore();
};
// FX.splitScreen(ctx, drawLeft, drawRight, o): two shots split by a jagged/zigzag divider (real life vs game).
//   o {k 1 (divider slide-in progress), t (flicker), x .5 (divider position, fraction), tilt .1 (rad), zig 26U, teeth 90U,
//      col '#FFFFFF', lw 14U, labels ['REAL LIFE', 'IN GAME'] | null, labelCols, horizontal false (top/bottom split)}
//   drawLeft / drawRight draw full frames with the caller's transform; the clip is in screen space.
FX.splitScreen = function (ctx, drawLeft, drawRight, o = {}) {
  const k = o.k ?? 1, t = o.t ?? 0, hz = !!o.horizontal, M = ctx.getTransform(), step = Math.floor(t * 15);
  const Lw = hz ? H : W, Lh = hz ? W : H;
  const pos = lerp(Lw * 1.15, Lw * (o.x ?? .5), backOut(clamp(k), 1.2)), tilt = o.tilt ?? .1, zig = o.zig ?? 26 * U, teeth = o.teeth ?? 90 * U;
  const pts = [];
  for (let v = -teeth, i = 0; v <= Lh + teeth; v += teeth / 2, i++) { const j = (i % 2 ? 1 : -1) * zig * (.7 + .5 * _fx_h(121, i, step)); const u = pos + (v - Lh / 2) * Math.tan(tilt) + j; pts.push(hz ? [v, u] : [u, v]); }
  const region = (left) => {
    ctx.beginPath();
    if (!hz) { ctx.moveTo(left ? -10 : W + 10, -teeth); pts.forEach(p => ctx.lineTo(p[0], p[1])); ctx.lineTo(left ? -10 : W + 10, H + teeth); }
    else { ctx.moveTo(-teeth, left ? -10 : H + 10); pts.forEach(p => ctx.lineTo(p[0], p[1])); ctx.lineTo(W + teeth, left ? -10 : H + 10); }
    ctx.closePath();
  };
  for (const [left, fn] of [[true, drawLeft], [false, drawRight]]) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); region(left); ctx.clip(); ctx.setTransform(M); fn(ctx); ctx.restore();
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  pathPts(ctx, pts, false); ctx.lineJoin = 'miter'; ctx.lineCap = 'round';
  const lw = o.lw ?? 14 * U; ctx.lineWidth = lw + 10 * U; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = lw; ctx.strokeStyle = o.col ?? '#FFFFFF'; ctx.stroke();
  if (o.labels !== null && k > .5) {
    const labs = o.labels || ['REAL LIFE', 'IN GAME'], cols = o.labelCols || ['#2F6BFF', '#FF3B5C'], s = 54 * U, a_ = easeOut(clamp((k - .5) * 2));
    labs.forEach((s_, i) => {
      const lx = hz ? W / 2 : (i ? (pos + W) / 2 : pos / 2), ly = hz ? (i ? (pos + H) / 2 - H * .2 : H * .07) : (FORMAT === 'long' ? H * .1 : H * .07);
      ctx.font = `900 ${s}px "${FONT}"`; const tw = ctx.measureText(s_).width;
      ctx.globalAlpha = a_; panel(ctx, lx - tw / 2 - s * .55, ly - s * .7, tw + s * 1.1, s * 1.4, cols[i], { r: s * .7, lw: 5 * U });
      text(ctx, s_, lx, ly + s * .04, s, '#FFFFFF', INK, 0, FONT, 900);
    });
  }
  ctx.restore();
};
// FX.morph(ctx, t, drawA, drawB, k, style): environment transformation from drawing A to drawing B (k 0..1).
//   style: 'sparkle-wipe' (shimmer band sweeps up, L6 0:02) | 'pixel' (cells flip in random order) | 'tile-flip' (tiles flip in a
//   diagonal wave) | 'ripple' (B grows from a wavy ring at x, y); or an object {style, x, y, cell, dir 'up'|'down'}
FX.morph = function (ctx, t, drawA, drawB, k, style = 'sparkle-wipe') {
  const so = typeof style === 'string' ? { style } : style, st = so.style || 'sparkle-wipe';
  if (k <= 0) { drawA(ctx); return; }
  if (k >= 1) { drawB(ctx); return; }
  const M = ctx.getTransform(), A = _fx_render('fxMorphA', ctx, drawA), B = _fx_render('fxMorphB', ctx, drawB), seed = 131;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (st === 'sparkle-wipe') {
    const up = so.dir !== 'down', band = 150 * U, yb = up ? lerp(H + band, -band, k) : lerp(-band, H + band, k);
    ctx.drawImage(A, 0, 0);
    ctx.save(); ctx.beginPath(); up ? ctx.rect(0, yb, W, H - yb + 1) : ctx.rect(0, 0, W, yb); ctx.clip(); ctx.drawImage(B, 0, 0); ctx.restore();
    const g = ctx.createLinearGradient(0, yb - band, 0, yb + band); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, yb - band, W, band * 2);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, yb - 3 * U, W, 6 * U);
    for (let i = 0; i < 16; i++) { const sx = _fx_h(seed, i, 1) * W, sy = yb + (_fx_h(seed, i, 2) - .5) * band * 1.4, tw = Math.max(0, Math.sin(t * 9 + i * 1.7)); _fx_sparkPath(ctx, sx, sy, (14 + 16 * _fx_h(seed, i, 3)) * U * (.4 + .6 * tw)); fillStroke(ctx, i % 3 ? '#FFFFFF' : '#FFF3A0', 2.5 * U, '#9C93B8'); }
  } else if (st === 'pixel') {
    const c = so.cell ?? 60 * U, cols = Math.ceil(W / c), rows = Math.ceil(H / c), win = .14;
    ctx.drawImage(A, 0, 0);
    ctx.save(); ctx.beginPath(); const fl = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const th = _fx_h(seed, i, j) * (1 - win) * .75 + (so.x !== undefined ? Math.hypot(i * c - so.x, j * c - (so.y ?? CY)) / Math.hypot(W, H) * .25 : (j / rows) * .25);
      if (k > th + win) ctx.rect(i * c, j * c, c, c); else if (k > th) fl.push([i * c, j * c, (k - th) / win]);
    }
    ctx.clip(); ctx.drawImage(B, 0, 0); ctx.restore();
    for (const [px, py, f] of fl) { const s = c * (1 - .3 * Math.sin(Math.PI * f)); ctx.drawImage(f < .5 ? A : B, px, py, c, c, px + (c - s) / 2, py + (c - s) / 2, s, s); ctx.fillStyle = rgba('#FFFFFF', .7 * Math.sin(Math.PI * f)); ctx.fillRect(px + (c - s) / 2, py + (c - s) / 2, s, s); }
  } else if (st === 'tile-flip') {
    const c = so.cell ?? 135 * U, cols = Math.ceil(W / c), rows = Math.ceil(H / c);
    ctx.drawImage(A, 0, 0);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const d = (i + j) / (cols + rows - 2) * .8, f = clamp((k - d) / .2), sx = Math.abs(Math.cos(f * Math.PI)), img = f < .5 ? A : B;
      if (f <= 0) continue;
      if (f >= 1) { ctx.drawImage(B, i * c, j * c, c, c, i * c, j * c, c, c); continue; }
      ctx.fillStyle = rgba(INK, .3); ctx.fillRect(i * c, j * c, c, c);
      ctx.save(); ctx.translate(i * c + c / 2, j * c + c / 2); ctx.scale(Math.max(.02, sx), 1);
      ctx.drawImage(img, i * c, j * c, c, c, -c / 2, -c / 2, c, c);
      ctx.fillStyle = rgba(f < .5 ? '#000000' : '#FFFFFF', .3 * (1 - sx)); ctx.fillRect(-c / 2, -c / 2, c, c);
      ctx.restore();
      const hw = c / 2 * Math.max(.02, sx), hh = c / 2;
      ctx.lineWidth = 3 * U; ctx.strokeStyle = rgba(INK, .55); ctx.strokeRect(i * c + c / 2 - hw, j * c + c / 2 - hh, hw * 2, hh * 2);
    }
  } else {
    const x = so.x ?? CX, y = so.y ?? CY, Rm = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) * 1.1, r = Rm * easeIn(k) * .3 + Rm * k * .7;
    ctx.drawImage(A, 0, 0);
    const wav = a => r + Math.sin(a * 9 + t * 8) * 16 * U * Math.min(1, r / (100 * U));
    ctx.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU, rr = wav(a); i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath();
    ctx.save(); ctx.clip(); ctx.drawImage(B, 0, 0); ctx.restore();
    ctx.lineWidth = 14 * U; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke(); ctx.lineWidth = 5 * U; ctx.strokeStyle = '#8FD3FF'; ctx.stroke();
    for (let j = 1; j <= 2; j++) { circle(ctx, x, y, r + j * 60 * U); ctx.lineWidth = 6 * U; ctx.strokeStyle = rgba('#FFFFFF', .5 / j); ctx.stroke(); }
  }
  ctx.restore(); ctx.setTransform(M);
};
// =====================================================================================
// C. Screen transitions: TRANS[name](out, A, B, k, o). out: identity transform, W x H. A, B: W x H canvases
//   (outgoing / incoming). k: linear progress 0..1. o {dir 'left'|'right'|'up'|'down' (the way the picture moves), x, y (focus, px), col}.
//   Every transition paints the whole of out. Default durations (s) in TRANS_DUR, measured on the reference videos.
// =====================================================================================
const _fx_dirv = d => typeof d === 'number' ? [Math.cos(d), Math.sin(d)] : ({ left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[d || 'left'] || [-1, 0]);
function _fx_reset(out) { out.setTransform(1, 0, 0, 1, 0, 0); out.globalAlpha = 1; out.globalCompositeOperation = 'source-over'; out.filter = 'none'; out.imageSmoothingEnabled = true; }
// draw img scaled by s and rotated by r about (px, py), then offset by (ox, oy)
function _fx_draw(out, img, s = 1, r = 0, px = CX, py = CY, ox = 0, oy = 0, a = 1) {
  out.globalAlpha = a; out.setTransform(1, 0, 0, 1, px + ox, py + oy); if (r) out.rotate(r); if (s !== 1) out.scale(s, s);
  out.drawImage(img, -px, -py); out.setTransform(1, 0, 0, 1, 0, 0); out.globalAlpha = 1;
}
// directional motion blur: squash the image along the motion axis into a small buffer and stretch it back (a smooth
// 1D blur), then a few averaged taps spread over len px along (dx, dy)
function _fx_smear(out, img, ox, oy, dx, dy, len, n = 5) {
  let src = img;
  const f = Math.max(1, Math.round(len / Math.max(1, n - 1) * .8));
  if (f > 1) {
    const hz = Math.abs(dx) >= Math.abs(dy), w = hz ? Math.ceil(W / f) : W, h = hz ? H : Math.ceil(H / f), S = _fx_buf('fxSmear', w, h);
    S.getContext('2d').drawImage(img, 0, 0, w, h); src = _fx_buf('fxSmear2'); src.getContext('2d').drawImage(S, 0, 0, w, h, 0, 0, W, H);
  }
  for (let i = 0; i < n; i++) { const q = n === 1 ? 0 : i / (n - 1) - .5; _fx_draw(out, src, 1, 0, CX, CY, ox + dx * len * q, oy + dy * len * q, 1 / (i + 1)); }
}
// hard cut (A before k .5, B after)
TRANS.cut = (out, A, B, k) => { _fx_reset(out); out.drawImage(k < .5 ? A : B, 0, 0); };
// whip pan (S5 00:01.1, 4-5 smeared frames): A slides out along dir and B follows right behind it, both with a
//   directional motion blur that peaks mid-way, plus speed streaks taken from the pictures' own colours.
//   No gap, no white, no flash: every frame shows picture. o {dir 'left'|'right'|'up'|'down', streaks 26}
TRANS.whip = (out, A, B, k, o = {}) => {
  _fx_reset(out);
  const [dx, dy] = _fx_dirv(o.dir), span = dx ? W : H, e = ease(clamp(k)), q = Math.sin(Math.PI * clamp(k));
  const blur = span * (.04 + .46 * Math.pow(q, 1.5)), img = k < .5 ? A : B;
  out.drawImage(img, 0, 0);
  _fx_smear(out, A, dx * e * span, dy * e * span, dx, dy, blur * .62, 9);
  _fx_smear(out, B, dx * (e - 1) * span, dy * (e - 1) * span, dx, dy, blur * .62, 9);
  // streaks: thin slices of the frame stretched along the motion (their colours come from the picture)
  const n = o.streaks ?? 0, seed = 171;   // stretched slices read as a video glitch: off unless asked
  out.globalAlpha = .32 * q;
  for (let i = 0; i < n; i++) {
    const a = _fx_h(seed, i, 1), th = (6 + 14 * _fx_h(seed, i, 2)) * U, len = span * (.5 + .9 * _fx_h(seed, i, 3)), off = (_fx_h(seed, i, 4) - .5) * span * 1.4 + dx * e * span * .3;
    if (dx) { const y = a * H; out.drawImage(img, 0, y, W, Math.max(1, th / 3), CX - len / 2 + off, y, len, th); }
    else { const x = a * W; out.drawImage(img, x, 0, Math.max(1, th / 3), H, x, CY - len / 2 + off, th, len); }
  }
  out.globalAlpha = 1;
};
// zoom-through: punch fast into (x, y) of A (the point is carried to the centre) with zoom blur + radial lines and a white pop,
//   then B zooms out of it and settles (o.zoom 7 = how far into A, o.zoomB 2.4 = B's starting scale, o.pop .4 = peak of the
//   white pop; kept low so the frame never reads as a white flash)
TRANS.zoomThrough = (out, A, B, k, o = {}) => {
  _fx_reset(out);
  out.fillStyle = '#FFFFFF'; out.fillRect(0, 0, W, H);
  if (k < .5) {
    const x = o.x ?? CX, y = o.y ?? CY, Z = o.zoom ?? 7, q = k * 2, e = easeIn(q), s = Math.exp(Math.log(Z) * e);
    const px = lerp(x, CX, Math.min(1, e * 1.4)), py = lerp(y, CY, Math.min(1, e * 1.4));
    for (let i = 0; i < 8; i++) { out.globalAlpha = 1 / (i + 1); const si = s * (1 - i * .022 * q); out.setTransform(si, 0, 0, si, px - x * si, py - y * si); out.drawImage(A, 0, 0); }
    _fx_reset(out);
    FX.speedLines(out, q, { kind: 'radial', x: px, y: py, n: 56, inner: Math.min(W, H) * (.45 - .25 * q), alpha: .85 * q, col: '#FFFFFF' });
    out.fillStyle = rgba('#FFFFFF', clamp((q - .75) / .25) * (o.pop ?? .4)); out.fillRect(0, 0, W, H);
  } else {
    const q = (k - .5) * 2, s = lerp(o.zoomB ?? 2.4, 1, easeOut5(q));
    for (let i = 0; i < 8; i++) _fx_draw(out, B, s * (1 + i * .02 * (1 - q)), 0, CX, CY, 0, 0, 1 / (i + 1));
    FX.speedLines(out, q + 1, { kind: 'radial', x: CX, y: CY, n: 56, inner: Math.min(W, H) * (.2 + .4 * q), alpha: .8 * (1 - q), col: '#FFFFFF' });
    out.fillStyle = rgba('#FFFFFF', (o.pop ?? .4) * Math.pow(1 - q, 3)); out.fillRect(0, 0, W, H);
  }
};
// flash (peaks at k .5; A before, B after). Kept for explicit use only, no recipe defaults to it, and it never
//   blanks the frame: the picture always shows through (peak .7). o {col, peak .7}
TRANS.flash = (out, A, B, k, o = {}) => { _fx_reset(out); out.drawImage(k < .5 ? A : B, 0, 0); out.fillStyle = rgba(o.col || '#FFFFFF', clamp((1 - Math.pow(Math.abs(2 * k - 1), 2)) * (o.peak ?? .7), 0, .85)); out.fillRect(0, 0, W, H); };
// dip to colour
TRANS.dip = (out, A, B, k, o = {}) => { _fx_reset(out); out.drawImage(k < .5 ? A : B, 0, 0); out.fillStyle = rgba(o.col || '#140E1C', clamp((1 - Math.abs(2 * k - 1)) * 1.5)); out.fillRect(0, 0, W, H); };
function _fx_irisR(x, y) { return Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) * 1.05; }
function _fx_iris(out, A, B, k, o, shape) {
  _fx_reset(out);
  const x = o.x ?? CX, y = o.y ?? CY, Rm = _fx_irisR(x, y) * (shape === 'star' ? 1.9 : 1), col = o.col || '#140E1C';
  const close = k < .5, q = close ? clamp(k / .42) : clamp((k - .58) / .42);
  const r = close ? Rm * (1 - easeIn(q)) : Rm * easeOut(q), rot = (close ? -1 : 1) * (1 - (close ? 1 - q : q)) * .9;
  out.drawImage(close ? A : B, 0, 0);
  out.beginPath(); out.rect(0, 0, W, H);
  if (r > .5) { if (shape === 'star') { _fx_starPath(out, x, y, r, r * .5, 5, -Math.PI / 2 + rot); out.rect(0, 0, W, H); } else out.arc(x, y, r, 0, TAU); }
  out.fillStyle = col; out.fill('evenodd');
  if (r > .5) {
    if (shape === 'star') _fx_starPath(out, x, y, r, r * .5, 5, -Math.PI / 2 + rot); else circle(out, x, y, r);
    out.lineJoin = 'round'; out.lineWidth = 16 * U; out.strokeStyle = INK; out.stroke(); out.lineWidth = 6 * U; out.strokeStyle = o.ring || '#FFD23C'; out.stroke();
  }
}
// iris: circle closes on (x, y) of A, opens on B
TRANS.iris = (out, A, B, k, o = {}) => _fx_iris(out, A, B, k, o, 'circle');
// star iris: spinning star closes and opens
TRANS.starIris = (out, A, B, k, o = {}) => _fx_iris(out, A, B, k, o, 'star');
function _fx_edgeClip(out, k, o, amp, period) {
  const [dx, dy] = _fx_dirv(o.dir || 'right'), ang = Math.atan2(dy, dx) + (o.tilt ?? .35), L = Math.hypot(W, H) / 2 + amp * 2;
  const p = lerp(-L, L, k), pts = [];
  for (let v = -L, i = 0; v <= L + period; v += period / 2, i++) pts.push([p + (i % 2 ? amp : -amp), v]);
  const ca = Math.cos(ang), sa = Math.sin(ang), tr = ([u, v]) => [CX + u * ca - v * sa, CY + u * sa + v * ca];
  return { poly: [tr([-L - amp * 3, -L]), ...pts.map(tr), tr([-L - amp * 3, pts[pts.length - 1][1]])], edge: pts.map(tr), tr, p, L, ang };
}
// diagonal wipe with a zigzag edge (B is revealed behind the edge travelling along dir)
TRANS.wipe = (out, A, B, k, o = {}) => {
  _fx_reset(out);
  const e = _fx_edgeClip(out, ease(k), o, 34 * U, 110 * U);
  out.drawImage(A, 0, 0);
  out.save(); pathPts(out, e.poly); out.clip(); out.drawImage(B, 0, 0); out.restore();
  pathPts(out, e.edge, false); out.lineJoin = 'miter'; out.lineWidth = 20 * U; out.strokeStyle = INK; out.stroke(); out.lineWidth = 8 * U; out.strokeStyle = o.col || '#FFFFFF'; out.stroke();
};
// push: B slides in and pushes A out (with an ink seam and a little motion smear at peak speed)
TRANS.push = (out, A, B, k, o = {}) => {
  _fx_reset(out);
  const [dx, dy] = _fx_dirv(o.dir), span = dx ? W : H, e = ease(k), v = 6 * k * (1 - k), blur = span * .035 * v;
  const ax = dx * e * span, ay = dy * e * span, bx = ax - dx * span, by = ay - dy * span;
  out.fillStyle = INK; out.fillRect(0, 0, W, H);
  _fx_smear(out, A, ax, ay, dx, dy, blur, 4); _fx_smear(out, B, bx, by, dx, dy, blur, 4);
  out.fillStyle = INK; if (dx) out.fillRect(CX + ax - dx * W / 2 - 5 * U, 0, 10 * U, H); else out.fillRect(0, CY + ay - dy * H / 2 - 5 * U, W, 10 * U);
};
// spin: A spins away accelerating with a rotational blur and zoom, B spins in and settles
TRANS.spin = (out, A, B, k, o = {}) => {
  _fx_reset(out);
  const dir = o.dir === 'right' || o.dir === 1 ? 1 : -1, first = k < .5, q = first ? easeIn(k * 2) : 1 - easeOut((k - .5) * 2);
  const ang = dir * (first ? 1 : -1) * q * Math.PI, sc = 1 + q * (Math.hypot(W, H) / Math.min(W, H) - 1 + .2), img = first ? A : B, spread = q * .35 * dir;
  out.fillStyle = o.col || '#241E4E'; out.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) _fx_draw(out, img, sc, ang - spread * (i / 5 - .5), CX, CY, 0, 0, 1 / (i + 1));
  FX.speedLines(out, k, { kind: 'radial', n: 40, alpha: .35 * q, inner: Math.min(W, H) * .3, col: '#FFFFFF' });
};
// glitch: displaced digital blocks mixing A and B + RGB split + noise bars, peaking at k .5
TRANS.glitch = (out, A, B, k, o = {}) => {
  _fx_reset(out);
  const st = Math.floor(k * 14), pk = 1 - Math.abs(2 * k - 1), mixB = smooth(clamp((k - .2) / .6)), seed = 141;
  const C = _fx_buf('fxGlitch'), c = C.getContext('2d');
  c.drawImage(k < .5 ? A : B, 0, 0);
  for (let i = 0; i < 18; i++) {
    const bw = W * (.15 + .7 * _fx_h(seed, i, st)), bh = H * (.012 + .07 * _fx_h(seed, i, st + 1)), bx = _fx_h(seed, i, st + 2) * (W - bw * .5), by = _fx_h(seed, i, st + 3) * H;
    const src = _fx_h(seed, i, st + 4) < mixB ? B : A, ox = (_fx_h(seed, i, st + 5) - .5) * W * .18 * pk;
    c.drawImage(src, bx, by, bw, bh, bx + ox, by, bw, bh);
  }
  const S = _fx_rgbSplit(C, (4 + 22 * pk) * U, null);
  out.drawImage(S, 0, 0);
  for (let i = 0; i < 7; i++) { const by = _fx_h(seed, i, st + 9) * H, bh = (2 + 10 * _fx_h(seed, i, st + 10)) * U; out.fillStyle = i % 3 ? rgba('#FFFFFF', .5 * pk) : rgba(['#FF3DA5', '#2ED3E6', '#B6FF3B'][i % 3], .6 * pk); out.fillRect(0, by, W, bh); }
};
// pixel: A pixelates out, B pixelates in (block size peaks at k .5)
TRANS.pixel = (out, A, B, k, o = {}) => {
  _fx_reset(out);
  const pk = 1 - Math.abs(2 * k - 1), b = Math.max(1, Math.round((o.size ?? 72 * U) * Math.pow(pk, 1.6))), img = k < .5 ? A : B;
  if (b <= 1.5) { out.drawImage(img, 0, 0); return; }
  const w = Math.ceil(W / b), h = Math.ceil(H / b), S = _fx_buf('fxPix', w, h);
  S.getContext('2d').drawImage(img, 0, 0, w, h);
  out.imageSmoothingEnabled = false; out.drawImage(S, 0, 0, w, h, 0, 0, w * b, h * b); out.imageSmoothingEnabled = true;
};
// smoke: poof clouds bloom from (x, y) to cover the screen, swap at k .5, clear outward
TRANS.smoke = (out, A, B, k, o = {}) => {
  _fx_reset(out);
  const x = o.x ?? CX, y = o.y ?? CY, g = 230 * U, cols = Math.ceil(W / g) + 2, rows = Math.ceil(H / g) + 2, Dm = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)), seed = 151;
  out.drawImage(k < .5 ? A : B, 0, 0);
  const P = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const px = (i - .5) * g + (j % 2 ? g / 2 : 0) + (_fx_h(seed, i, j) - .5) * g * .4, py = (j - .5) * g * .9 + (_fx_h(seed, i, j + 50) - .5) * g * .3;
    const dn = Math.hypot(px - x, py - y) / Dm, r0 = g * (.78 + .2 * _fx_h(seed, i, j + 90));
    let r;
    if (k < .5) { const d = dn * .55, f = clamp((k * 2 - d) / .4); r = r0 * backOut(f, 1.6); }
    else { const d = dn * .45, f = clamp(((k - .5) * 2 - d) / .5); r = r0 * (1 - easeIn(f)); }
    if (r > 1) { const out_ = k < .5 ? 0 : clamp(((k - .5) * 2 - dn * .45) / .5) * g * .5, an = Math.atan2(py - y, px - x); P.push([px + Math.cos(an) * out_, py + Math.sin(an) * out_, r]); }
  }
  if (P.length) _fx_cloud(out, P, o.col || '#FFFFFF', { ink: o.ink || '#8C82AA', lw: 5 * U, glossMin: g * .5 });
};
// smear: the spin reveal (S4 00:47.4). A spins away with a rotational smear and B spins in and settles; the frame
//   is covered at every angle by a zoomed copy of the same picture (no background colour). o {dir -1|1|'left'|'right', turns .5}
TRANS.smear = (out, A, B, k, o = {}) => {
  _fx_reset(out);
  const dir = o.dir === 'right' || o.dir === 1 ? 1 : -1, first = k < .5, q = first ? easeIn(clamp(k * 2)) : 1 - easeOut(clamp((k - .5) * 2));
  const img = first ? A : B, ang = dir * (first ? 1 : -1) * q * Math.PI * (o.turns ?? .5), cover = Math.hypot(W, H) / Math.min(W, H);
  const sc = 1 + q * .35, spread = q * .5 * dir;
  _fx_draw(out, img, cover * sc, ang * .6, CX, CY, 0, 0, 1);
  for (let i = 0; i < 7; i++) _fx_draw(out, img, sc * (1 + q * (cover - 1) * .5), ang - spread * (i / 6 - .5), CX, CY, 0, 0, 1 / (i + 1));
};
// poof (bible/07: 2 frames in, ~14 held, 2-6 out): a cloud burst over the subject hides the swap: A shows around the
//   cloud while it grows, B is behind it when it clears. Local, not a full-screen white. For transformations and size
//   changes. o {x, y (cloud centre, px), r (cloud radius, default 40 % of the short side), col, ink}
TRANS.poof = (out, A, B, k, o = {}) => {
  _fx_reset(out);
  const x = o.x ?? CX, y = o.y ?? CY * 1.08, R = o.r ?? Math.min(W, H) * .4, seed = 181;
  out.drawImage(k < .45 ? A : B, 0, 0);
  const inK = clamp(k / .1), outK = clamp((k - .8) / .2), P = [];
  for (let i = 0; i < 15; i++) {
    const ring = i === 0 ? 0 : i < 6 ? .45 : .85, a = i * 2.39996 + _fx_h(seed, i, 1) * .6, d = R * ring * (.85 + .3 * _fx_h(seed, i, 2));
    const r0 = R * (i === 0 ? .62 : i < 6 ? .5 : .4) * (.85 + .3 * _fx_h(seed, i, 3));
    const wob = 1 + .04 * Math.sin(k * 40 + i * 1.7), grow = backOut(clamp(inK * 1.15 - ring * .15), 1.6), drift = 1 + outK * .5;
    const r = r0 * grow * wob * (1 - easeIn(outK));
    if (r > 1) P.push([x + Math.cos(a) * d * drift, y + Math.sin(a) * d * drift * .8, r]);
  }
  if (P.length) _fx_cloud(out, P, o.col || '#FFFFFF', { ink: o.ink || '#8C82AA', lw: 5 * U, glossMin: R * .3 });
};
// stitch (brand mark): a sun-yellow patch tape with dashed stitching zips across along dir; B is sewn in behind it,
//   and our stitched patch badge rides the tape through the middle of the frame. o {dir, tilt .3, col}
TRANS.stitch = (out, A, B, k, o = {}) => {
  _fx_reset(out);
  const bw = 160 * U, e = _fx_edgeClip(out, ease(k), Object.assign({ tilt: .3 }, o), 0, 120 * U);
  const { tr, p, L } = e, band = (u0, u1) => [tr([u0, -L]), tr([u1, -L]), tr([u1, L]), tr([u0, L])];
  out.drawImage(A, 0, 0);
  out.save(); pathPts(out, band(-L * 3, p - bw / 2)); out.clip(); out.drawImage(B, 0, 0); out.restore();
  pathPts(out, band(p - bw / 2, p + bw / 2)); out.fillStyle = o.col || PAL.sun; out.fill();
  out.lineWidth = 9 * U; out.strokeStyle = INK; out.lineJoin = 'round'; out.stroke();
  pathPts(out, band(p - bw / 2, p - bw * .3)); out.fillStyle = 'rgba(255,255,255,.32)'; out.fill();
  out.setLineDash([28 * U, 18 * U]); out.lineDashOffset = -k * 700 * U; out.lineCap = 'round';
  for (const f of [-.3, .3]) { const a = tr([p + f * bw, -L]), b = tr([p + f * bw, L]); out.beginPath(); out.moveTo(a[0], a[1]); out.lineTo(b[0], b[1]); out.lineWidth = 8 * U; out.strokeStyle = '#B86B00'; out.stroke(); }
  out.setLineDash([]);
  const c = tr([p, 0]), r = bw * .62;
  out.save(); out.translate(c[0], c[1]); out.rotate(e.ang + k * 1.2 - .6);
  rrect(out, -r, -r, 2 * r, 2 * r, r * .32); fillStroke(out, '#FFD84A', 9 * U);
  out.setLineDash([16 * U, 11 * U]); rrect(out, -r * .78, -r * .78, r * 1.56, r * 1.56, r * .22); out.lineWidth = 6 * U; out.strokeStyle = '#B86B00'; out.stroke(); out.setLineDash([]);
  _fx_starPath(out, 0, r * .04, r * .48, r * .22); fillStroke(out, '#FFFFFF', 6 * U);
  out.restore();
};
// default durations in seconds (measured on the reference videos; cut = 0)
Object.assign(TRANS_DUR, {
  cut: 0, whip: 5 / 30, zoomThrough: 12 / 30, flash: 3 / 30, dip: .4, iris: .6, starIris: .7, wipe: .35, push: .3,
  spin: .45, glitch: .3, pixel: .4, smoke: 18 / 30, stitch: .5, smear: 8 / 30, poof: 20 / 30,
});
// =====================================================================================
// V13 power FX (episode 3, reusable; competitor S1 0:13.2 / 0:28.2 forcefield bubble, L5 laser eyes)
// FX.shield(ctx, t, o): a hex-cell forcefield bubble around a character, pops in with overshoot, shimmers, ripples on
//   hits and pops at t1. o {t0, t1 (pop), x, y (centre), r, col '#5CE1FF', hits [t...] (ripple + flash where something
//   bounced off), hitAt [dx, dy] (direction of the hit, unit), alpha 1, hex true, seed}. Returns the current radius.
FX.shield = function (ctx, t, o = {}) {
  const t0 = o.t0 ?? 0, lt = t - t0; if (lt < 0) return 0;
  const col = o.col || '#5CE1FF', R0 = o.r || 220 * U, a0 = o.alpha ?? 1;
  let s = backOut(clamp(lt / .22), 2.4), a = a0;
  if (o.t1 !== undefined && t >= o.t1) { const q = clamp((t - o.t1) / .18); if (q >= 1) return 0; s *= 1 + .35 * q; a *= 1 - q; }
  const R = R0 * s * (1 + .015 * Math.sin(t * 7));
  ctx.save(); ctx.translate(o.x, o.y); ctx.globalAlpha *= a;
  const g = ctx.createRadialGradient(0, 0, R * .55, 0, 0, R); g.addColorStop(0, rgba(col, .05)); g.addColorStop(.85, rgba(col, .22)); g.addColorStop(1, rgba(col, .5));
  circle(ctx, 0, 0, R); ctx.fillStyle = g; ctx.fill();
  if (o.hex !== false) {
    ctx.save(); circle(ctx, 0, 0, R); ctx.clip();
    const c = R / 5, hx = c * Math.sqrt(3); ctx.lineWidth = 2.2 * U; ctx.strokeStyle = rgba(lighten(col, .5), .45);
    ctx.beginPath();
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
      const cx = i * hx + (j % 2 ? hx / 2 : 0), cy = j * c * 1.5, d = Math.hypot(cx, cy) / R; if (d > 1.05) continue;
      for (let k = 0; k <= 6; k++) { const an = Math.PI / 6 + k * Math.PI / 3, px = cx + Math.cos(an) * c * .92, py = cy + Math.sin(an) * c * .92; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    }
    ctx.stroke();
    // shimmer band sweeping across the dome
    const k = (lt * .6) % 1; ctx.rotate(-.6); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(-R + k * R * 2.4 - R * .4, -R, R * .22, R * 2);
    ctx.restore();
  }
  circle(ctx, 0, 0, R); ctx.lineWidth = 6 * U; ctx.strokeStyle = rgba(lighten(col, .3), .95); ctx.stroke();
  circle(ctx, 0, 0, R + 4 * U); ctx.lineWidth = 3 * U; ctx.strokeStyle = rgba(INK, .5); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ellipse(ctx, -R * .42, -R * .52, R * .2, R * .09, -.6); ctx.fill();
  for (const h of o.hits || []) {
    const d = t - h; if (d < 0 || d > .45) continue;
    const [ux, uy] = o.hitAt || [-1, -.2], m = Math.hypot(ux, uy) || 1, px = ux / m * R, py = uy / m * R;
    for (let i = 0; i < 3; i++) { const q = clamp(d / .45 - i * .15); if (q <= 0) continue; ctx.beginPath(); ctx.arc(px, py, R * .15 + q * R * .55, 0, TAU); ctx.lineWidth = (7 - i * 2) * U * (1 - q); ctx.strokeStyle = rgba('#FFFFFF', .9 * (1 - q)); ctx.stroke(); }
    const fl = clamp(1 - d / .12); if (fl > 0) { circle(ctx, 0, 0, R); ctx.fillStyle = rgba(lighten(col, .6), .35 * fl); ctx.fill(); }
  }
  ctx.restore();
  return R;
};
// FX.beam(ctx, t, o): a glowing energy beam (laser stare, tractor beam) from (x0, y0) to (x1, y1). Grows to the target in
//   o.grow s, flickers at 15 Hz, wobbles, sparks at the end. o {t0, t1, x0, y0, x1, y1, col '#FF5E7E', core '#FFFFFF', w 26U, grow .12, sparks true, seed}
FX.beam = function (ctx, t, o = {}) {
  const t0 = o.t0 ?? 0, lt = t - t0; if (lt < 0) return;
  let a = 1; if (o.t1 !== undefined && t > o.t1) { a = 1 - clamp((t - o.t1) / .1); if (a <= 0) return; }
  const k = easeOut(clamp(lt / (o.grow ?? .12))), x1 = lerp(o.x0, o.x1, k), y1 = lerp(o.y0, o.y1, k);
  const fl = .85 + .15 * Math.sin(Math.floor(t * 15) * 2.1), w = (o.w || 26 * U) * fl, col = o.col || '#FF5E7E';
  const ang = Math.atan2(y1 - o.y0, x1 - o.x0), len = Math.hypot(x1 - o.x0, y1 - o.y0);
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(o.x0, o.y0); ctx.rotate(ang); ctx.lineCap = 'round';
  const wob = (s) => { ctx.beginPath(); ctx.moveTo(0, 0); for (let i = 1; i <= 12; i++) ctx.lineTo(len * i / 12, Math.sin(i * 1.3 + t * 40) * w * .08 * s); };
  wob(1); ctx.lineWidth = w * 2.6; ctx.strokeStyle = rgba(col, .25); ctx.stroke();
  wob(1); ctx.lineWidth = w * 1.4; ctx.strokeStyle = rgba(col, .85); ctx.stroke();
  wob(.5); ctx.lineWidth = w * .5; ctx.strokeStyle = o.core || '#FFFFFF'; ctx.stroke();
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 1.6); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; circle(ctx, 0, 0, w * 1.6); ctx.fill();
  ctx.restore();
  if (o.sparks !== false && k >= 1) {
    const g2 = ctx.createRadialGradient(x1, y1, 0, x1, y1, w * 2.4); g2.addColorStop(0, rgba('#FFFFFF', .9 * a)); g2.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g2; circle(ctx, x1, y1, w * 2.4); ctx.fill();
    FX.sparks(ctx, t, { t0: t0 + (o.grow ?? .12) + Math.floor((lt - .12) / .18) * .18, x: x1, y: y1, n: 8, angle: ang + Math.PI, spread: 1.6, seed: (o.seed || 1) + Math.floor(lt / .18), colors: [col, '#FFE27D', '#FFFFFF'] });
  }
};
// FX.cracks(ctx, t, o): jagged cracks that spread from a point over 0.35 s (a shell, a screen, a wall), with a hot glow.
//   o {t0, x, y, r 260U (reach), n 7, col '#FF3B30' (glow), ink INK, lw 6U, glow true, seed, k (0..1 override of the growth)}
FX.cracks = function (ctx, t, o = {}) {
  const lt = t - (o.t0 ?? 0); if (lt < 0 && o.k === undefined) return;
  const k = o.k ?? easeOut(clamp(lt / .35)), R = o.r || 260 * U, n = o.n || 7, r = rng((o.seed || 1) * 3.7), lw = o.lw || 6 * U;
  ctx.save(); ctx.translate(o.x, o.y); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const paths = [];
  for (let i = 0; i < n; i++) {
    const a0 = i / n * TAU + (r() - .5) * .6, L = R * (.55 + .45 * r()) * k, pts = [[0, 0]]; let a = a0, x = 0, y = 0;
    for (let s = 0; s < 6; s++) { a += (r() - .5) * .9; x += Math.cos(a) * L / 6; y += Math.sin(a) * L / 6; pts.push([x, y]); }
    paths.push(pts); if (r() < .5) { const b = pts[3]; paths.push([b, [b[0] + Math.cos(a0 + 1) * L * .25, b[1] + Math.sin(a0 + 1) * L * .25]]); }
  }
  const stroke = (lwk, style) => { ctx.beginPath(); for (const p of paths) { ctx.moveTo(p[0][0], p[0][1]); for (const q of p.slice(1)) ctx.lineTo(q[0], q[1]); } ctx.lineWidth = lwk; ctx.strokeStyle = style; ctx.stroke(); };
  if (o.glow !== false) { stroke(lw * 4, rgba(o.col || '#FF3B30', .3)); stroke(lw * 2, rgba(o.col || '#FF3B30', .7)); }
  stroke(lw, o.ink || INK);
  ctx.restore();
};
// FX.motes(ctx, t, o): ambient floating motes (dust in a sunbeam, magic sparkles, embers) so a held frame is never still.
//   Pure in t: each mote drifts on its own slow loop. o {x0, y0, x1, y1 (screen box, default full frame), n 26, col '#FFFFFF',
//   size 7U, kind 'dot'|'sparkle'|'ember', rise 40U/s, alpha .55, seed}
FX.motes = function (ctx, t, o = {}) {
  const x0 = o.x0 ?? 0, x1 = o.x1 ?? W, y0 = o.y0 ?? 0, y1 = o.y1 ?? H, n = o.n || 26, sz = o.size || 7 * U, col = o.col || '#FFFFFF', kind = o.kind || 'dot', rise = o.rise ?? 40 * U, seed = o.seed || 1;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const h1 = hash1(seed * 31 + i), h2 = hash1(seed * 17 + i * 3), h3 = hash1(seed * 7 + i * 5), span = y1 - y0;
    const y = y1 - ((h2 * span + t * rise * (.5 + h3)) % span), x = x0 + h1 * (x1 - x0) + Math.sin(t * (.6 + h3) + i) * 30 * U;
    const tw = .5 + .5 * Math.sin(t * (2 + h1 * 3) + i * 2), s = sz * (.5 + h2) * (kind === 'sparkle' ? .6 + .6 * tw : 1);
    ctx.globalAlpha = (o.alpha ?? .55) * (kind === 'dot' ? .6 + .4 * tw : tw);
    if (kind === 'sparkle') { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - s * 2); ctx.quadraticCurveTo(x, y, x + s * 2, y); ctx.quadraticCurveTo(x, y, x, y + s * 2); ctx.quadraticCurveTo(x, y, x - s * 2, y); ctx.quadraticCurveTo(x, y, x, y - s * 2); ctx.fill(); }
    else { const g = ctx.createRadialGradient(x, y, 0, x, y, s * 2); g.addColorStop(0, kind === 'ember' ? '#FFE27D' : col); g.addColorStop(1, rgba(kind === 'ember' ? '#FF5A2E' : col, 0)); ctx.fillStyle = g; circle(ctx, x, y, s * 2); ctx.fill(); }
  }
  ctx.restore();
};
