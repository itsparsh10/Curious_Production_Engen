// =====================================================================================
//  Patch Studio engine v2 · ui.js · on-screen UI kit (game chrome + video overlays)
//  Every UI.* function draws in SCREEN space and takes lt = seconds since the element appeared.
//  Elements that leave take o.out (lt at which the exit starts). Pure functions of (lt, o).
//
//  Timings measured frame by frame from the reference videos (30 fps, .work/study/ui_ref/*):
//    DAY card (S5 09.30-10.40, S1 10.9, S4 16.5): letters write on 1 per frame, the numeral slams in
//      at ~2x for 2 frames, settles with a yellow ring (5 frames) and a 6-frame underline swoosh,
//      holds, blur-fades in 3 frames: 1.1 s total. Captions are hidden meanwhile (UI.dayCardDur).
//    Plate day card (L6 5:05.8): plate stretches in, medallion + ribbon +0.1 s, text +0.2, pips +0.3, ~2.5 s.
//    Pop-ins: backOut over 0.2-0.25 s (~110 % overshoot); exits 0.12-0.15 s (fast, no overshoot).
//    Counters (S4 16.5, S6 28.4, S7 8.5, S8 21.3): digits roll like an odometer with vertical blur,
//      pill grows ~7 % while rolling, +N floater on gains, 1.15x bump on each step, gold ring at target.
//    Subscribe gag (S1 35.1): button pops in 0.2 s, cursor arrives 0.3 s later, press squash 2 frames,
//      flips to SUBSCRIBED + bell on release (~0.6 s), bell rings 0.5 s.
//    Comment sheet (S3 46.3, S5 47.2): slides up in ~0.2 s, keyword types at ~9 chars/s, send tap,
//      posted row pushes in, count ticks 31.7K -> 48.1K in 2.4 s.
//    Chat (S6 11.3): new lines slide up ~0.15 s; input types ~16 chars/s with a block cursor.
//    Speed check (L3 57.6): panel fades in 0.2 s, bars fill 0.3 s, then the TOO SLOW stamp slams.
//  Layout: default positions keep the caption band clear (short ~56-72 % of H, long ~62-78 % of H).
// =====================================================================================
var UI = window.UI = window.UI || {};

const _ui_LONG = FORMAT === 'long';
const _ui_pick = (s, l) => _ui_LONG ? l : s;
const _ui_S = U * (_ui_LONG ? 1 : 1.4);                      // UI size unit (measured: shorts HUD pills ~90 px tall at 1920, long ~65 px at 1080)
// UI.captionBand = [y0, y1] screen band the compositor's captions use; default layouts keep it clear
UI.captionBand = _ui_LONG ? [H * .62, H * .78] : [H * .56, H * .72];
const _ui_C = {
  glass: 'rgba(20,24,46,.84)', glass2: 'rgba(255,255,255,.12)', navy: '#1E2A5E', navyD: '#141B45', navyL: '#2C3A7A',
  yellow: '#FFD93B', gold: '#FFC93C', goldD: '#E39A00', red: '#FF3B5C', redD: '#C41D3A', green: '#26C966', greenD: '#14984A',
  grey: '#D5DAE3', greyD: '#8F97A6', cyan: '#3ED6FF', orange: '#FF8A1F', pink: '#FF5FA8', purple: '#8B4DFF', blue: '#3E8BFF',
  dark: '#2A1F24', sub: '#8B8595', paper: '#FFFFFF',
};
// UI.RARITY[name] = [fill, tag colour, trade points] for COMMON RARE EPIC LEGENDARY MYTHIC PRICELESS
UI.RARITY = {
  COMMON: ['#B4BCC8', '#7D8696', 1], RARE: ['#4A94FF', '#1F5FD1', 3], EPIC: ['#B06BFF', '#7130D9', 6],
  LEGENDARY: ['#FFB627', '#D97A00', 12], MYTHIC: ['#FF4F8B', '#C3135A', 20], PRICELESS: ['#FFE14D', '#E39A00', 99],
};
const _ui_UCOL = ['#FF7AC0', '#45DAFF', '#FF6161', '#7FB2FF', '#7CF07C', '#FFD23F', '#C9A2FF', '#FFA149'];
// nesting depth: device frames call screen callbacks that may call other UI functions (no SCREEN reset inside)
let _ui_nest = 0;
const _ui_scr = ctx => { if (!_ui_nest) SCREEN(ctx); };

// ---------- timing ----------
// visibility envelope: backOut pop over din, fast exit over dout after o.out -> {s, a, k, q} or null
function _ui_vis(lt, o = {}, din = .24, dout = .14) {
  if (lt < 0) return null;
  let s = din > 0 ? backOut(clamp(lt / din), o.over ?? 1.8) : 1, a = din > 0 ? clamp(lt / (din * .35)) : 1, q = 0;
  if (o.out != null && lt >= o.out) { q = clamp((lt - o.out) / dout); if (q >= 1) return null; s *= 1 - .3 * easeIn(q); a *= 1 - easeIn(q); }
  return { s: Math.max(.001, s), a, k: din > 0 ? clamp(lt / din) : 1, q };
}
function _ui_push(ctx, ax, ay, s = 1, a = 1, r = 0, sy) {
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(ax, ay); if (r) ctx.rotate(r); ctx.scale(s, sy ?? s); ctx.translate(-ax, -ay);
}
const _ui_steps = (st, lt) => { let v = st[0][1]; for (const s of st) if (lt >= s[0]) v = s[1]; return v; };
// a value source: number | fn(lt) | [[t, v], ...] steps | {from, to, t0, t1, ease}
function _ui_val(v, lt) {
  if (typeof v === 'function') return v(lt);
  if (Array.isArray(v)) return v.length ? _ui_steps(v, lt) : 0;
  if (v && typeof v === 'object') {
    if (v.steps) return _ui_steps(v.steps, lt);
    const e = typeof v.ease === 'string' ? EASE[v.ease] : v.ease || easeOut;
    return lerp(v.from ?? 0, v.to ?? 0, e(inv(v.t0 ?? 0, v.t1 ?? 1, lt)));
  }
  return v ?? 0;
}
// time since the displayed string last changed (scans back <= 0.6 s): {age, delta, rolling, isolated}
function _ui_change(f, key, lt, look = 18) {
  const dt = 1 / FPS, K = t => key(f(t));
  const k0 = K(lt), k1 = K(lt - dt), k2 = K(lt - 2 * dt);
  const rolling = k0 !== k1 && k1 !== k2;
  let prev = k0;
  for (let i = 0; i < look; i++) {
    const b = K(lt - (i + 1) * dt);
    if (b !== prev) return { age: i * dt, delta: f(lt - i * dt) - f(lt - (i + 1) * dt), rolling, isolated: K(lt - (i + 2) * dt) === b };
    prev = b;
  }
  return { age: 99, delta: 0, rolling: false, isolated: true };
}
const _ui_kfmt = n => { const a = Math.abs(n); const f1 = (x, s) => (x).toFixed(x >= 100 ? 0 : 1).replace(/\.0$/, '') + s;
  return a >= 1e9 ? f1(n / 1e9, 'B') : a >= 1e6 ? f1(n / 1e6, 'M') : a >= 1e4 ? f1(n / 1e3, 'K') : fmt(n); };
// UI.kfmt(n) -> '8,821' | '12.4K' | '4.2M' | '1B' (comment / follower style short numbers)
UI.kfmt = _ui_kfmt;

// ---------- text ----------
const _ui_font = (size, font = UIF, weight = 700) => `${weight} ${Math.max(1, size).toFixed(1)}px "${font}"`;
function _ui_tw(ctx, str, size, font = UIF, weight = 700) { ctx.font = _ui_font(size, font, weight); return ctx.measureText(str).width; }
// text(ctx, str, x, y, size, {fill, stroke, sw, font, weight, align, maxW, shadow}) -> size used (shrinks to fit maxW)
function _ui_text(ctx, str, x, y, size, o = {}) {
  const font = o.font || UIF, wt = o.weight ?? (font === TITLE || font === LUCKY ? 400 : 700);
  let sz = size;
  if (o.maxW) { const w = _ui_tw(ctx, str, sz, font, wt); if (w > o.maxW) sz *= o.maxW / w; }
  ctx.font = _ui_font(sz, font, wt); ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  const yy = y + sz * (o.dy ?? .04);
  if (o.shadow) {
    const d = sz * .07; ctx.fillStyle = typeof o.shadow === 'string' ? o.shadow : 'rgba(30,14,40,.35)';
    if (o.sw) { ctx.lineWidth = o.sw; ctx.strokeStyle = ctx.fillStyle; ctx.strokeText(str, x, yy + d); }
    ctx.fillText(str, x, yy + d);
  }
  if (o.sw) { ctx.lineWidth = o.sw; ctx.strokeStyle = o.stroke || INK; ctx.strokeText(str, x, yy); }
  ctx.fillStyle = o.fill || '#fff'; ctx.fillText(str, x, yy);
  return sz;
}
// greedy word wrap -> lines (first line can be shorter by indent)
function _ui_wrap(ctx, str, maxW, size, font = UIF, weight = 700, indent = 0) {
  ctx.font = _ui_font(size, font, weight);
  const words = String(str).split(/\s+/).filter(Boolean), lines = []; let cur = '';
  for (const w of words) {
    const tryS = cur ? cur + ' ' + w : w, lim = maxW - (lines.length ? 0 : indent);
    if (ctx.measureText(tryS).width > lim && cur) { lines.push(cur); cur = w; } else cur = tryS;
  }
  if (cur || !lines.length) lines.push(cur);
  return lines;
}
const _ui_grad = (ctx, y0, y1, c0, c1, c2) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c0); if (c2) { g.addColorStop(.5, c1); g.addColorStop(1, c2); } else g.addColorStop(1, c1); return g; };

// ---------- panels + buttons ----------
// chunky panel: soft drop, gradient fill, ink outline, optional gloss streak and inner rim
function _ui_box(ctx, x, y, w, h, col, o = {}) {
  const r = o.r ?? Math.min(w, h) * .2, lw = o.lw ?? 5 * _ui_S;
  // review.js collects every UI panel's on-screen box (after pop-in scale) to catch clipping and face cover
  if (typeof window !== 'undefined' && window.__UIBOX) { const m = ctx.getTransform(), P = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, b]) => [m.a * a + m.c * b + m.e, m.b * a + m.d * b + m.f]); window.__UIBOX.push([Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1])), o.tag || '']); }
  if (o.drop !== false) { ctx.fillStyle = o.dropCol || 'rgba(32,16,40,.22)'; rrect(ctx, x, y + (o.dy ?? 7 * _ui_S), w, h, r); ctx.fill(); }
  rrect(ctx, x, y, w, h, r);
  ctx.fillStyle = typeof col !== 'string' ? col : (o.flat || col.startsWith('rgba')) ? col : _ui_grad(ctx, y, y + h, lighten(col, o.hi ?? .12), darken(col, o.lo ?? .1));
  ctx.fill();
  if (o.gloss) { ctx.save(); rrect(ctx, x, y, w, h, r); ctx.clip(); ctx.fillStyle = `rgba(255,255,255,${o.gloss === true ? .3 : o.gloss})`; rrect(ctx, x + Math.min(r * .7, w * .1), y + h * .1, w - Math.min(r * 1.4, w * .2), h * .26, h * .13); ctx.fill(); ctx.restore(); }
  if (o.rim) { rrect(ctx, x + lw * .9, y + lw * .9, w - lw * 1.8, h - lw * 1.8, Math.max(0, r - lw)); ctx.lineWidth = 2.5 * _ui_S; ctx.strokeStyle = o.rim === true ? 'rgba(255,255,255,.18)' : o.rim; ctx.stroke(); }
  if (lw) { rrect(ctx, x, y, w, h, r); ctx.lineWidth = lw; ctx.strokeStyle = o.ink || INK; ctx.lineJoin = 'round'; ctx.stroke(); }
}
// translucent dark game-chrome panel (chat, players, toasts)
function _ui_glass(ctx, x, y, w, h, o = {}) {
  const r = o.r ?? 18 * _ui_S;
  rrect(ctx, x, y, w, h, r); ctx.fillStyle = o.col || _ui_C.glass; ctx.fill();
  rrect(ctx, x + 2 * _ui_S, y + 2 * _ui_S, w - 4 * _ui_S, h - 4 * _ui_S, r - 2 * _ui_S); ctx.lineWidth = 2 * _ui_S; ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke();
  rrect(ctx, x, y, w, h, r); ctx.lineWidth = o.lw ?? 3.5 * _ui_S; ctx.strokeStyle = o.ink || 'rgba(10,8,20,.9)'; ctx.stroke();
}
// glossy 3D button centred at (cx, cy); press 0..1 pushes the face down onto its lip
function _ui_button(ctx, cx, cy, w, h, col, label, o = {}) {
  const p = clamp(o.press || 0), lip = h * .13, r = o.r ?? h * .5, lw = o.lw ?? 4.5 * _ui_S, x = cx - w / 2, y = cy - h / 2;
  if (o.drop !== false) { ctx.fillStyle = 'rgba(32,16,40,.22)'; rrect(ctx, x, y + lip + 5 * _ui_S, w, h, r); ctx.fill(); }
  rrect(ctx, x, y + lip, w, h - lip, r); ctx.fillStyle = darken(col, .32); ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
  const fy = y + lip * p, fh = h - lip;
  _ui_box(ctx, x, fy, w, fh, col, { r, lw, drop: false, gloss: .34 });
  if (label) {
    const fs = o.size ?? fh * .5, ix = o.icon ? fs * .75 : 0;
    if (o.icon) _ui_icon(ctx, o.icon, cx - _ui_tw(ctx, label, fs, o.font || TITLE, 400) / 2 - ix * .35, fy + fh / 2, fs * .55, o.iconO || {});
    _ui_text(ctx, label, cx + ix * .4, fy + fh / 2, fs, { fill: o.fg || '#fff', sw: o.fg && o.fg !== '#fff' ? 0 : fs * .16, font: o.font || TITLE, maxW: w - h * .5 - ix });
  }
}
UI.button = (ctx, cx, cy, w, h, col, label, o) => _ui_button(ctx, cx, cy, w, h, col, label, o);   // UI.button(ctx, cx, cy, w, h, col, label, {press, icon, size, fg})

// ---------- small FX ----------
function _ui_star(ctx, x, y, r, n = 5, k = .5, rot = -Math.PI / 2) { ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r * k : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); }
function _ui_poly(ctx, x, y, r, n, rot = -Math.PI / 2) { ctx.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i * TAU / n; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); }
function _ui_heartPath(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y + r * .85); ctx.bezierCurveTo(x - r * 1.3, y + r * .02, x - r * .95, y - r * 1.05, x, y - r * .4); ctx.bezierCurveTo(x + r * .95, y - r * 1.05, x + r * 1.3, y + r * .02, x, y + r * .85); ctx.closePath(); }
// expanding pulse ring, k 0..1
function _ui_ring(ctx, x, y, r, k, col = _ui_C.yellow, lw = 6 * _ui_S, sy = 1) {
  if (k <= 0 || k >= 1) return;
  ctx.save(); ctx.globalAlpha *= 1 - k; ctx.strokeStyle = col; ctx.lineWidth = lw * (1 - k * .6);
  ctx.beginPath(); ctx.ellipse(x, y, r * (.55 + .6 * easeOut(k)), r * sy * (.55 + .6 * easeOut(k)), 0, 0, TAU); ctx.stroke(); ctx.restore();
}
// radial burst dashes, k 0..1
function _ui_burst(ctx, x, y, r0, r1, k, n = 10, col = '#fff', lw = 5 * _ui_S, rot = 0) {
  if (k <= 0 || k >= 1) return;
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = lw * (1 - k * .5); ctx.lineCap = 'round'; ctx.globalAlpha *= 1 - easeIn(k);
  for (let i = 0; i < n; i++) {
    const a = rot + i * TAU / n, d0 = lerp(r0, r1, easeOut(k)), d1 = d0 + (r1 - r0) * .35 * (1 - k);
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0); ctx.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1); ctx.stroke();
  }
  ctx.restore();
}
// twinkling 4-point sparkles scattered in an ellipse (rx, ry) around (x, y)
function _ui_sparkles(ctx, x, y, rx, ry, lt, n = 8, seed = 1, col = '#FFF6C9', size = 16 * _ui_S) {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const a = hash1(seed * 13 + i) * TAU, d = .75 + .35 * hash1(seed * 7 + i * 3), ph = hash1(seed + i * 11);
    const k = Math.max(0, Math.sin((lt * 2.2 + ph) * TAU)); if (k <= .02) continue;
    _ui_star(ctx, x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, size * k * (.6 + .6 * hash1(i + seed)), 4, .3);
    ctx.fillStyle = col; ctx.fill();
  }
  ctx.restore();
}

// ---------- icons (our own designs) ----------
// UI.icon(ctx, kind, x, y, r, {lw, col}) kinds: coin gem robuxLike heart follower person players burger skull flame star bell
//   trophy clock shield eye bolt egg check cross lock chat menu emote cash apple respawn crown play live pin question send
//   leave camera  · any 1-2 char string draws a lettered badge · a function(ctx, x, y, r) draws a custom icon
function _ui_icon(ctx, kind, x, y, r, o = {}) {
  if (!kind) return;
  if (typeof kind === 'function') return kind(ctx, x, y, r, o);
  const lw = o.lw ?? Math.max(2 * U, r * .13), I = INK;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const ink = (w = lw) => { ctx.lineWidth = w; ctx.strokeStyle = I; ctx.stroke(); };
  const fill = c => { ctx.fillStyle = c; ctx.fill(); };
  const vg = (c0, c1) => _ui_grad(ctx, y - r, y + r, c0, c1);
  const badge = c => { circle(ctx, x, y, r); fill(vg(lighten(c, .18), darken(c, .12))); ink(); };
  const gloss = () => { ellipse(ctx, x - r * .36, y - r * .42, r * .22, r * .12, -.6); fill('rgba(255,255,255,.6)'); };
  const person = (cx, cy, k, c = '#fff') => { circle(ctx, cx, cy - k * .3, k * .3); fill(c); ctx.beginPath(); ctx.ellipse(cx, cy + k * .52, k * .55, k * .42, 0, Math.PI, 0); ctx.closePath(); fill(c); };
  switch (kind === 'robux' ? 'robuxLike' : kind === 'oof' || kind === 'fails' ? 'skull' : kind === 'views' ? 'eye' : kind === 'speed' ? 'bolt' : kind === 'streak' ? 'flame' : kind === 'time' ? 'clock' : kind) {
    case 'coin': circle(ctx, x, y, r); fill(vg('#FFE877', '#F2A100')); ink(); circle(ctx, x, y, r * .68); ctx.lineWidth = lw * .7; ctx.strokeStyle = '#C97F00'; ctx.stroke();
      _ui_star(ctx, x, y + r * .03, r * .4); fill('#FFF3B0'); ctx.lineWidth = lw * .5; ctx.strokeStyle = '#C97F00'; ctx.stroke(); gloss(); break;
    case 'robuxLike': _ui_poly(ctx, x, y, r, 6); fill(vg('#7CF7BA', '#10AE5E')); ink(); _ui_poly(ctx, x, y, r * .62, 6); ctx.lineWidth = lw * .6; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.stroke();
      _ui_star(ctx, x, y, r * .42, 4, .34); fill('#FFFFFF'); gloss(); break;
    case 'gem': ctx.beginPath(); ctx.moveTo(x - r * .92, y - r * .28); ctx.lineTo(x - r * .48, y - r * .78); ctx.lineTo(x + r * .48, y - r * .78); ctx.lineTo(x + r * .92, y - r * .28); ctx.lineTo(x, y + r * .9); ctx.closePath(); fill(vg('#9BF6FF', '#169FDB')); ink();
      ctx.beginPath(); ctx.moveTo(x - r * .92, y - r * .28); ctx.lineTo(x + r * .92, y - r * .28); ctx.moveTo(x - r * .3, y - r * .78); ctx.lineTo(x - r * .4, y - r * .28); ctx.lineTo(x, y + r * .9); ctx.lineTo(x + r * .4, y - r * .28); ctx.lineTo(x + r * .3, y - r * .78); ctx.lineWidth = lw * .5; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.stroke(); break;
    case 'heart': _ui_heartPath(ctx, x, y + r * .05, r); fill(vg(o.col ? lighten(o.col, .2) : '#FF7E97', o.col || '#E8173F')); ink(); ellipse(ctx, x - r * .45, y - r * .3, r * .18, r * .1, -.7); fill('rgba(255,255,255,.6)'); break;
    case 'follower': badge(o.col || '#3E6BFF'); person(x, y + r * .05, r * .62); break;
    case 'person': person(x, y, r, o.col || '#fff'); break;
    case 'players': person(x + r * .38, y, r * .72, o.col ? darken(o.col, .25) : '#B9C3D6'); person(x - r * .22, y + r * .08, r * .82, o.col || '#fff'); break;
    case 'burger': ctx.beginPath(); ctx.ellipse(x, y - r * .1, r * .92, r * .66, 0, Math.PI, 0); ctx.closePath(); fill(vg('#FFC566', '#E8892A')); ink();
      for (const [dx, dy] of [[-.4, -.42], [0, -.55], [.38, -.4]]) { ellipse(ctx, x + dx * r, y + dy * r, r * .08, r * .05); fill('#FFF6DD'); }
      rrect(ctx, x - r * .98, y - r * .12, r * 1.96, r * .24, r * .12); fill('#57C84D'); ink(lw * .7);
      rrect(ctx, x - r * .9, y + r * .1, r * 1.8, r * .3, r * .15); fill('#7A3E1D'); ink();
      rrect(ctx, x - r * .86, y + r * .42, r * 1.72, r * .34, r * .17); fill('#F0A03C'); ink(); break;
    case 'skull': badge(o.col || '#FF3B5C'); circle(ctx, x, y - r * .1, r * .5); fill('#fff'); rrect(ctx, x - r * .3, y + r * .14, r * .6, r * .36, r * .1); fill('#fff');
      circle(ctx, x - r * .2, y - r * .1, r * .14); fill(I); circle(ctx, x + r * .2, y - r * .1, r * .14); fill(I); seg(ctx, x - r * .1, y + r * .36, x - r * .1, y + r * .48, lw * .5); seg(ctx, x + r * .1, y + r * .36, x + r * .1, y + r * .48, lw * .5); break;
    case 'flame': { const fl = (k, c) => { ctx.beginPath(); ctx.moveTo(x, y - r * k); ctx.bezierCurveTo(x + r * .3 * k, y - r * .45 * k, x + r * .85 * k, y - r * .2 * k, x + r * .72 * k, y + r * .35 * k); ctx.bezierCurveTo(x + r * .6 * k, y + r * .85 * k, x + r * .25 * k, y + r * k, x, y + r * k); ctx.bezierCurveTo(x - r * .25 * k, y + r * k, x - r * .65 * k, y + r * .85 * k, x - r * .72 * k, y + r * .35 * k); ctx.bezierCurveTo(x - r * .8 * k, y - r * .05 * k, x - r * .45 * k, y - r * .25 * k, x - r * .3 * k, y - r * .6 * k); ctx.bezierCurveTo(x - r * .12 * k, y - r * .35 * k, x - r * .05 * k, y - r * .62 * k, x, y - r * k); ctx.closePath(); fill(c); };
      fl(1, vg('#FFC83B', '#FF4A1F')); ink(); ctx.save(); ctx.translate(0, r * .28); fl(.55, '#FFE98A'); ctx.restore(); break; }
    case 'star': _ui_star(ctx, x, y + r * .05, r, 5, .5); fill(vg('#FFF07A', '#FFB300')); ink(); break;
    case 'bell': ctx.beginPath(); ctx.moveTo(x - r * .62, y + r * .45); ctx.bezierCurveTo(x - r * .62, y - r * .8, x + r * .62, y - r * .8, x + r * .62, y + r * .45); ctx.lineTo(x + r * .82, y + r * .62); ctx.lineTo(x - r * .82, y + r * .62); ctx.closePath();
      fill(vg(o.col ? lighten(o.col, .2) : '#FFE36A', o.col || '#F2A100')); ink(); circle(ctx, x, y + r * .8, r * .17); fill(o.col || '#F2A100'); ink(lw * .7); circle(ctx, x, y - r * .66, r * .12); fill(o.col || '#F2A100'); ink(lw * .7); break;
    case 'trophy': ctx.beginPath(); ctx.arc(x - r * .55, y - r * .35, r * .3, Math.PI * .5, Math.PI * 1.5); ctx.moveTo(x + r * .55, y - r * .65); ctx.arc(x + r * .55, y - r * .35, r * .3, -Math.PI * .5, Math.PI * .5); ctx.lineWidth = lw * 1.6; ctx.strokeStyle = I; ctx.stroke(); ctx.lineWidth = lw * .7; ctx.strokeStyle = '#F2A100'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - r * .62, y - r * .75); ctx.lineTo(x + r * .62, y - r * .75); ctx.bezierCurveTo(x + r * .62, y + r * .1, x + r * .2, y + r * .25, x, y + r * .25); ctx.bezierCurveTo(x - r * .2, y + r * .25, x - r * .62, y + r * .1, x - r * .62, y - r * .75); ctx.closePath(); fill(vg('#FFEB7A', '#F2A100')); ink();
      rrect(ctx, x - r * .12, y + r * .2, r * .24, r * .36, r * .05); fill('#E89400'); ink(lw * .8); rrect(ctx, x - r * .5, y + r * .52, r, r * .3, r * .08); fill('#7A4A2A'); ink(); break;
    case 'clock': circle(ctx, x, y, r); fill(vg('#FFFFFF', '#E7ECF5')); ink(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; seg(ctx, x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .72, x + Math.cos(a) * r * .82, y + Math.sin(a) * r * .82, lw * .7); }
      { const a = (o.t || 0) * TAU * .5 - Math.PI / 2; seg(ctx, x, y, x + Math.cos(a) * r * .58, y + Math.sin(a) * r * .58, lw * .9); } seg(ctx, x, y, x + r * .38, y + r * .05, lw * .9); circle(ctx, x, y, r * .1); fill(I); break;
    case 'shield': ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * .82, y - r * .64); ctx.lineTo(x + r * .74, y + r * .12); ctx.quadraticCurveTo(x + r * .56, y + r * .72, x, y + r); ctx.quadraticCurveTo(x - r * .56, y + r * .72, x - r * .74, y + r * .12); ctx.lineTo(x - r * .82, y - r * .64); ctx.closePath();
      fill(vg(o.col ? lighten(o.col, .3) : '#8FD0FF', o.col || '#2F6BFF')); ink(); ctx.beginPath(); ctx.moveTo(x, y - r * .7); ctx.lineTo(x - r * .52, y - r * .45); ctx.lineTo(x - r * .48, y + r * .1); ctx.quadraticCurveTo(x - r * .35, y + r * .5, x, y + r * .7); ctx.closePath(); fill('rgba(255,255,255,.35)'); break;
    case 'eye': badge(o.col || '#FF3B5C'); ctx.beginPath(); ctx.moveTo(x - r * .64, y); ctx.quadraticCurveTo(x, y - r * .66, x + r * .64, y); ctx.quadraticCurveTo(x, y + r * .66, x - r * .64, y); ctx.closePath(); fill('#fff'); circle(ctx, x, y, r * .24); fill(I); break;
    case 'bolt': badge(o.col || '#7B4DFF'); pathPts(ctx, [[x + r * .14, y - r * .72], [x - r * .42, y + r * .1], [x - r * .02, y + r * .1], [x - r * .16, y + r * .74], [x + r * .44, y - r * .12], [x + r * .04, y - r * .12]]); fill('#FFE14A'); ink(lw * .6); break;
    case 'egg': ellipse(ctx, x, y + r * .08, r * .72, r * .92); fill(vg(o.col ? lighten(o.col, .3) : '#C4A0FF', o.col || '#6A3BE0')); ink();
      for (const [dx, dy, s] of [[-.3, -.2, .14], [.25, .15, .18], [-.1, .45, .1], [.3, -.45, .09]]) { circle(ctx, x + dx * r, y + dy * r, s * r); fill('rgba(255,255,255,.45)'); } break;
    case 'check': badge(o.col || '#22C46E'); ctx.beginPath(); ctx.moveTo(x - r * .42, y + r * .02); ctx.lineTo(x - r * .1, y + r * .34); ctx.lineTo(x + r * .46, y - r * .3); ctx.lineWidth = lw * 1.5; ctx.strokeStyle = '#fff'; ctx.stroke(); break;
    case 'cross': badge(o.col || '#FF3B5C'); seg(ctx, x - r * .32, y - r * .32, x + r * .32, y + r * .32, lw * 1.4, '#fff'); seg(ctx, x + r * .32, y - r * .32, x - r * .32, y + r * .32, lw * 1.4, '#fff'); break;
    case 'lock': ctx.beginPath(); ctx.arc(x, y - r * .12, r * .4, Math.PI, 0); ctx.lineWidth = lw * 2.3; ctx.strokeStyle = I; ctx.stroke(); ctx.lineWidth = lw * 1.1; ctx.strokeStyle = '#C9D2DE'; ctx.stroke();
      rrect(ctx, x - r * .66, y - r * .14, r * 1.32, r * .98, r * .2); fill(vg('#FFE36A', '#F2A100')); ink(); circle(ctx, x, y + r * .25, r * .13); fill(I); rrect(ctx, x - r * .05, y + r * .28, r * .1, r * .26, r * .04); fill(I); break;
    case 'chat': rrect(ctx, x - r * .8, y - r * .62, r * 1.6, r * 1.1, r * .32); fill(o.col || '#fff'); ctx.beginPath(); ctx.moveTo(x - r * .4, y + r * .4); ctx.lineTo(x - r * .5, y + r * .8); ctx.lineTo(x + r * .02, y + r * .44); ctx.closePath(); fill(o.col || '#fff');
      for (let i = -1; i <= 1; i++) { circle(ctx, x + i * r * .36, y - r * .07, r * .1); fill(o.bg || '#2A3050'); } break;
    case 'menu': for (let i = -1; i <= 1; i++) seg(ctx, x - r * .62, y + i * r * .46, x + r * .62, y + i * r * .46, r * .24, o.col || '#fff'); break;
    case 'emote': circle(ctx, x, y, r * .78); ctx.lineWidth = r * .17; ctx.strokeStyle = o.col || '#fff'; ctx.stroke(); circle(ctx, x - r * .26, y - r * .16, r * .11); fill(o.col || '#fff'); circle(ctx, x + r * .26, y - r * .16, r * .11); fill(o.col || '#fff');
      ctx.beginPath(); ctx.arc(x, y + r * .02, r * .38, .35, Math.PI - .35); ctx.lineWidth = r * .15; ctx.stroke(); break;
    case 'cash': rrect(ctx, x - r, y - r * .62, r * 2, r * 1.24, r * .2); fill(vg('#8BE38B', '#3BAE4A')); ink(); circle(ctx, x, y, r * .4); fill('#2E8A3A'); _ui_text(ctx, '$', x, y, r * .62, { fill: '#C9F7C9', font: TITLE }); break;
    case 'apple': circle(ctx, x - r * .3, y + r * .1, r * .6); circle(ctx, x + r * .3, y + r * .1, r * .6); ctx.beginPath(); ctx.arc(x - r * .3, y + r * .12, r * .62, 0, TAU); ctx.arc(x + r * .3, y + r * .12, r * .62, 0, TAU); fill(vg('#FF6B6B', '#D61F2C'));
      ctx.beginPath(); ctx.moveTo(x, y - r * .4); ctx.bezierCurveTo(x - r * .5, y - r * .7, x - r * 1.05, y - r * .3, x - r * .9, y + r * .35); ctx.bezierCurveTo(x - r * .75, y + r * .9, x - r * .25, y + r * .95, x, y + r * .78); ctx.bezierCurveTo(x + r * .25, y + r * .95, x + r * .75, y + r * .9, x + r * .9, y + r * .35); ctx.bezierCurveTo(x + r * 1.05, y - r * .3, x + r * .5, y - r * .7, x, y - r * .4); ctx.closePath(); fill(vg('#FF6B6B', '#D61F2C')); ink();
      seg(ctx, x, y - r * .38, x + r * .08, y - r * .82, lw * .9); ellipse(ctx, x + r * .32, y - r * .7, r * .26, r * .12, -.5); fill('#4CC94C'); ink(lw * .6); gloss(); break;
    case 'respawn': badge(o.col || '#FF3B5C'); for (const s of [0, Math.PI]) { ctx.beginPath(); ctx.arc(x, y, r * .5, s + .35, s + Math.PI - .25); ctx.lineWidth = lw * 1.25; ctx.strokeStyle = '#fff'; ctx.stroke(); const a = s + Math.PI - .25, px = x + Math.cos(a) * r * .5, py = y + Math.sin(a) * r * .5; _ui_poly(ctx, px, py, r * .22, 3, a + Math.PI * .5 + .2); fill('#fff'); } break;
    case 'crown': pathPts(ctx, [[x - r * .85, y + r * .55], [x - r * .95, y - r * .45], [x - r * .45, y], [x, y - r * .7], [x + r * .45, y], [x + r * .95, y - r * .45], [x + r * .85, y + r * .55]]); fill(vg('#FFEB7A', '#F2A100')); ink(); for (const dx of [-.5, 0, .5]) { circle(ctx, x + dx * r, y + r * .3, r * .1); fill(dx ? '#3EC2FF' : '#FF3B5C'); } break;
    case 'play': badge(o.col || '#FF3B5C'); _ui_poly(ctx, x + r * .1, y, r * .46, 3, 0); fill('#fff'); break;
    case 'live': circle(ctx, x, y, r); fill(o.col || '#FF2D45'); break;
    case 'pin': circle(ctx, x, y - r * .3, r * .45); fill('#FF3B5C'); ink(lw * .7); seg(ctx, x, y + r * .1, x, y + r * .8, lw * .9); break;
    case 'question': badge(o.col || '#8B4DFF'); _ui_text(ctx, '?', x, y, r * 1.2, { fill: '#fff', font: LUCKY }); break;
    case 'send': badge(o.col || '#3E8BFF'); pathPts(ctx, [[x - r * .42, y - r * .4], [x + r * .5, y], [x - r * .42, y + r * .4], [x - r * .25, y]]); fill('#fff'); break;
    case 'leave': rrect(ctx, x - r * .75, y - r * .7, r * .9, r * 1.4, r * .15); ctx.lineWidth = lw * 1.2; ctx.strokeStyle = o.col || '#fff'; ctx.stroke(); seg(ctx, x - r * .1, y, x + r * .8, y, lw * 1.2, o.col || '#fff'); _ui_poly(ctx, x + r * .78, y, r * .3, 3, 0); fill(o.col || '#fff'); break;
    case 'camera': rrect(ctx, x - r * .85, y - r * .5, r * 1.2, r, r * .2); fill('#fff'); pathPts(ctx, [[x + r * .4, y - r * .1], [x + r * .9, y - r * .45], [x + r * .9, y + r * .45], [x + r * .4, y + r * .1]]); fill('#fff'); break;
    default:
      if (typeof kind === 'string' && kind.length <= 3) { badge(o.col || _ui_C.gold); _ui_text(ctx, kind, x, y, r * (kind.length > 1 ? .9 : 1.15), { fill: '#fff', sw: r * .18, font: TITLE }); }
  }
  ctx.restore();
}
UI.icon = (ctx, kind, x, y, r, o) => _ui_icon(ctx, kind, x, y, r, o);   // UI.icon(ctx, kind, x, y, r, {col, lw})

// ---------- cursors ----------
// UI.cursor(ctx, x, y, s, {kind: 'hand'|'arrow'|'pencil'|'block', rot, col, press}) tip at (x, y), s = length in px
function _ui_cursor(ctx, x, y, s, o = {}) {
  const kind = o.kind || 'hand', k = s / 100;
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot ?? (kind === 'arrow' ? 0 : -.5)); ctx.scale(k * (1 - .06 * (o.press || 0)), k * (1 - .06 * (o.press || 0)));
  const lw = Math.max(3, 5 * U / k * (s / (s + 40))) , col = o.col || '#FFFFFF';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (kind === 'arrow') {
    pathPts(ctx, [[0, 0], [0, 64], [15, 50], [26, 74], [37, 69], [26, 46], [46, 46]]);
    ctx.lineWidth = lw * 1.1; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
  } else if (kind === 'pencil') {
    const wd = 26;
    pathPts(ctx, [[0, 0], [-wd / 2, 34], [wd / 2, 34]]); ctx.fillStyle = '#F6CE98'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
    pathPts(ctx, [[0, 0], [-5, 12], [5, 12]]); ctx.fillStyle = INK; ctx.fill();
    rrect(ctx, -wd / 2, 34, wd, 150, 4); ctx.fillStyle = _ui_grad(ctx, 0, 0, o.col || '#FF4B3A', '#FF4B3A'); ctx.fillStyle = o.col || '#FF4B3A'; ctx.fill(); ctx.stroke();
    rrect(ctx, -wd / 2 + 5, 40, 6, 138, 3); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
    rrect(ctx, -wd / 2 - 1, 184, wd + 2, 18, 3); ctx.fillStyle = '#C9D2DE'; ctx.fill(); ctx.stroke();
    rrect(ctx, -wd / 2, 202, wd, 22, 8); ctx.fillStyle = '#FF9DB0'; ctx.fill(); ctx.stroke();
  } else if (kind === 'block') {
    rrect(ctx, -26, 30, 52, 190, 8); ctx.fillStyle = o.col || '#FF5E3A'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
    rrect(ctx, -22, 0, 44, 44, 10); ctx.fillStyle = o.skin || '#EFC6A7'; ctx.fill(); ctx.stroke();
  } else {
    // cartoon glove: union outline (stroke every part, then fill every part), then knuckle lines
    const parts = [[-12, 0, 24, 62, 12], [-30, 40, 58, 54, 18], [-40, 50, 20, 34, 10], [-27, 92, 54, 22, 7]];
    ctx.lineWidth = lw * 2; ctx.strokeStyle = INK; for (const p of parts) { rrect(ctx, ...p); ctx.stroke(); }
    parts.forEach((p, i) => { rrect(ctx, ...p); ctx.fillStyle = i === 3 ? darken(col, .08) : col; ctx.fill(); });
    ctx.lineWidth = lw * .7; ctx.strokeStyle = INK2;
    for (const yy of [56, 70]) { ctx.beginPath(); ctx.moveTo(12, yy); ctx.lineTo(24, yy); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-12, 46); ctx.lineTo(-12, 60); ctx.stroke();
    rrect(ctx, -6, 6, 6, 22, 3); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill();
  }
  ctx.restore();
}
// UI.cursor(ctx, x, y, s, {kind: 'hand'|'arrow'|'pencil'|'block', rot, col, press}) cartoon pointer, tip at (x, y)
UI.cursor = (ctx, x, y, s, o) => _ui_cursor(ctx, x, y, s, o);
// a cursor that flies in to press (tx, ty) at time tp and leaves: draws itself and returns press amount 0..1
function _ui_presser(ctx, lt, tx, ty, tp, o = {}) {
  const s = o.size ?? 150 * _ui_S, dx = o.fromX ?? s * 1.1, dy = o.fromY ?? s * 1.6;
  const tin = tp - (o.lead ?? .28), tout = tp + (o.hold ?? .14);
  if (lt < tin || lt > tout + .35) return 0;
  let k = lt < tp ? easeOut(inv(tin, tp, lt)) : lt < tout ? 1 : 1 - easeIn(inv(tout, tout + .35, lt));
  const press = lt >= tp - .03 && lt <= tout ? Math.sin(Math.PI * inv(tp - .03, tout, lt)) : 0;
  const kind = o.kind || 'hand';
  _ui_cursor(ctx, lerp(tx + dx, tx, k) + press * 4 * _ui_S, lerp(ty + dy, ty, k) + press * 6 * _ui_S, s, { kind, rot: o.rot ?? (kind === 'arrow' ? -.15 : -.55), col: o.col, press });
  if (lt >= tp && lt < tp + .3) _ui_ring(ctx, tx, ty, 60 * _ui_S, (lt - tp) / .3, '#fff', 5 * _ui_S);
  return press;
}

// ---------- rolling numbers ----------
// draws str with odometer-rolling digits; v = numeric value, rate = units/s. Returns width. align 'left'|'center'|'right'
function _ui_roll(ctx, str, v, rate, x, y, size, o = {}) {
  const font = o.font || TITLE, wt = font === TITLE || font === LUCKY ? 400 : 800;
  ctx.font = _ui_font(size, font, wt);
  let dw = 0; for (let d = 0; d < 10; d++) dw = Math.max(dw, ctx.measureText(String(d)).width);
  const ws = [...str].map(c => /\d/.test(c) ? dw : ctx.measureText(c).width), tw = ws.reduce((a, b) => a + b, 0);
  let cx = o.align === 'left' ? x : o.align === 'right' ? x - tw : x - tw / 2;
  const nd = (str.match(/\d/g) || []).length, sw = o.sw ?? size * .14, lh = size * 1.05, fill = o.fill || '#fff';
  let di = 0;
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const yy = y + size * .05;
  const draw = (c, px, py, a = 1) => { ctx.globalAlpha *= a; if (sw) { ctx.lineWidth = sw; ctx.strokeStyle = o.stroke || INK; ctx.strokeText(c, px, py); } ctx.fillStyle = fill; ctx.fillText(c, px, py); ctx.globalAlpha /= a; };
  for (let i = 0; i < str.length; i++) {
    const c = str[i], w = ws[i], px = cx + w / 2;
    if (/\d/.test(c)) {
      const place = nd - 1 - di++, spd = Math.abs(rate) / Math.pow(10, place);   // digit changes per second
      if (spd > 2.5 && o.roll !== false) {
        ctx.save(); ctx.beginPath(); ctx.rect(px - w, yy - size * .52, w * 2, size * 1.04); ctx.clip();
        if (spd > 14) {   // too fast to read: vertical smear
          const d = +c; for (let j = -2; j <= 2; j++) draw(String((d + j + 10) % 10), px, yy + j * lh * .32, j ? .28 : .75);
        } else {
          const fr = (Math.abs(v) / Math.pow(10, place)) % 1, d = +c, dir = rate >= 0 ? 1 : -1;
          draw(c, px, yy - fr * lh * dir); draw(String((d + dir + 10) % 10), px, yy + (1 - fr) * lh * dir); draw(c, px, yy - (fr - .12) * lh * dir, .3);
        }
        ctx.restore();
      } else draw(c, px, yy);
    } else draw(c, px, yy);
    cx += w;
  }
  ctx.restore();
  return tw;
}

// ---------- avatars + emote faces ----------
// UI.avatar(ctx, x, y, r, id, {face, bg, t, square}) round (or rounded-square) portrait of a cast member
function _ui_avatar(ctx, x, y, r, id, o = {}) {
  ctx.save();
  if (o.square) rrect(ctx, x - r, y - r, r * 2, r * 2, r * .3); else circle(ctx, x, y, r);
  ctx.fillStyle = o.bg || '#BFD9F5'; ctx.fill(); ctx.clip();
  if (id && typeof CP !== 'undefined' && CP.CAST && CP.CAST[id]) {
    const k = CP.scaleOf ? CP.scaleOf(id) : 1, s = r * (o.zoom || 1.3) / Math.max(.4, k);
    CP.draw(ctx, { id, x, y: y + CP.headOffset(id, s) + r * (o.dy ?? .2), s, pose: 'idle', face: o.face || 'happy', t: o.t || 0 });
  } else {
    const c = o.col || _ui_ucol(id);
    rrect(ctx, x - r * .55, y - r * .5, r * 1.1, r * 1.0, r * .2); ctx.fillStyle = '#F4D7B8'; ctx.fill();
    rrect(ctx, x - r * .7, y + r * .52, r * 1.4, r * .9, r * .2); ctx.fillStyle = c; ctx.fill();
    rrect(ctx, x - r * .6, y - r * .62, r * 1.2, r * .36, r * .16); ctx.fillStyle = darken(c, .35); ctx.fill();
    circle(ctx, x - r * .2, y - r * .02, r * .09); circle(ctx, x + r * .2, y - r * .02, r * .09); ctx.fillStyle = INK; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y + r * .14, r * .2, .3, Math.PI - .3); ctx.lineWidth = r * .07; ctx.strokeStyle = INK; ctx.stroke();
  }
  ctx.restore();
  if (o.square) rrect(ctx, x - r, y - r, r * 2, r * 2, r * .3); else circle(ctx, x, y, r);
  ctx.lineWidth = o.lw ?? Math.max(2.5 * U, r * .1); ctx.strokeStyle = o.ring || INK; ctx.stroke();
}
// UI.avatar(ctx, x, y, r, castId | name, {face, bg, square, zoom}) round portrait (generic blocky head for non-cast names)
UI.avatar = (ctx, x, y, r, id, o) => _ui_avatar(ctx, x, y, r, id, o);
// blocky emote face glyph: happy sad angry laugh love shock cool dizzy tired sleepy wink super
function _ui_face(ctx, x, y, s, kind = 'happy', o = {}) {
  const lw = Math.max(2 * U, s * .07);
  rrect(ctx, x - s / 2, y - s / 2, s, s, s * .22); ctx.fillStyle = o.col || '#F7F4EE'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.fillStyle = INK;
  const ex = s * .19, ey = y - s * .08, er = s * .075;
  const eyes = () => { ellipse(ctx, x - ex, ey, er, er * 1.35); ctx.fill(); ellipse(ctx, x + ex, ey, er, er * 1.35); ctx.fill(); };
  const arcM = (r0, a0, a1, dy = .12) => { ctx.beginPath(); ctx.arc(x, y + s * dy, s * r0, a0, a1); ctx.stroke(); };
  const openM = (w, h, dy = .17) => { ctx.beginPath(); ctx.moveTo(x - s * w, y + s * dy); ctx.lineTo(x + s * w, y + s * dy); ctx.quadraticCurveTo(x + s * w, y + s * (dy + h), x, y + s * (dy + h)); ctx.quadraticCurveTo(x - s * w, y + s * (dy + h), x - s * w, y + s * dy); ctx.closePath(); ctx.fillStyle = '#5A1730'; ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; };
  switch (kind) {
    case 'sad': eyes(); arcM(.16, Math.PI + .5, -.5, .34); ellipse(ctx, x + ex + s * .03, ey + s * .17, s * .035, s * .06); ctx.fillStyle = '#56B8FF'; ctx.fill(); break;
    case 'angry': eyes(); seg(ctx, x - ex - s * .1, ey - s * .17, x - ex + s * .09, ey - s * .08, lw); seg(ctx, x + ex + s * .1, ey - s * .17, x + ex - s * .09, ey - s * .08, lw); rrect(ctx, x - s * .17, y + s * .17, s * .34, s * .1, s * .03); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke(); break;
    case 'laugh': case 'super': for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(x + sx * ex, ey + s * .04, s * .075, Math.PI, 0); ctx.stroke(); } openM(.22, .24, .12); break;
    case 'love': for (const sx of [-1, 1]) { _ui_heartPath(ctx, x + sx * ex, ey, s * .1); ctx.fillStyle = '#FF3B6B'; ctx.fill(); } arcM(.15, .3, Math.PI - .3, .1); break;
    case 'shock': for (const sx of [-1, 1]) { circle(ctx, x + sx * ex, ey, s * .11); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke(); circle(ctx, x + sx * ex, ey, s * .045); ctx.fillStyle = INK; ctx.fill(); } ellipse(ctx, x, y + s * .25, s * .08, s * .1); ctx.fillStyle = '#5A1730'; ctx.fill(); ctx.stroke(); break;
    case 'cool': rrect(ctx, x - s * .36, ey - s * .08, s * .72, s * .15, s * .05); ctx.fill(); arcM(.14, .4, Math.PI - .4, .1); break;
    case 'dizzy': for (const sx of [-1, 1]) { ctx.beginPath(); for (let a = 0; a < 9; a += .3) ctx.lineTo(x + sx * ex + Math.cos(a) * s * .01 * a, ey + Math.sin(a) * s * .01 * a); ctx.lineWidth = lw * .7; ctx.stroke(); } ctx.lineWidth = lw; ctx.beginPath(); for (let i = 0; i <= 6; i++) ctx.lineTo(x - s * .18 + i * s * .06, y + s * .22 + (i % 2 ? -1 : 1) * s * .03); ctx.stroke(); break;
    case 'tired': case 'sleepy': seg(ctx, x - ex - s * .08, ey, x - ex + s * .08, ey, lw); seg(ctx, x + ex - s * .08, ey, x + ex + s * .08, ey, lw); ellipse(ctx, x, y + s * .23, s * .06, s * .05); ctx.stroke(); break;
    case 'wink': ellipse(ctx, x - ex, ey, er, er * 1.35); ctx.fill(); ctx.beginPath(); ctx.arc(x + ex, ey + s * .04, s * .075, Math.PI, 0); ctx.stroke(); arcM(.15, .3, Math.PI - .3, .1); break;
    default: eyes(); arcM(.16, .35, Math.PI - .35, .08);
  }
  ctx.restore();
}
UI.face = (ctx, x, y, s, kind, o) => _ui_face(ctx, x, y, s, kind, o);   // UI.face(ctx, x, y, size, 'happy'|'sad'|...)
// @@PART2

// ---------- ribbon banner (day-card subtitles, WINNER ribbons) ----------
function _ui_ribbon(ctx, cx, cy, w, h, col, label, o = {}) {
  const lw = o.lw ?? 4 * _ui_S, t = h * .75, dk = darken(col, .32);
  for (const sx of [-1, 1]) {
    pathPts(ctx, [[cx + sx * (w / 2 - t * .5), cy - h * .22], [cx + sx * (w / 2 + t), cy - h * .22], [cx + sx * (w / 2 + t * .62), cy + h * .24], [cx + sx * (w / 2 + t), cy + h * .7], [cx + sx * (w / 2 - t * .5), cy + h * .7]]);
    ctx.fillStyle = dk; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  }
  _ui_box(ctx, cx - w / 2, cy - h / 2, w, h, col, { r: h * .14, lw, drop: false, gloss: .22 });
  if (label && (o.textK ?? 1) > 0) { ctx.save(); ctx.globalAlpha *= o.textK ?? 1; _ui_text(ctx, label, cx, cy, h * .56, { fill: '#fff', sw: h * .14, font: o.font || TITLE, maxW: w * .9 }); ctx.restore(); }
}

// ---------- progress dots ----------
function _ui_dots(ctx, lt, x, y, o = {}) {
  const n = o.n ?? 5, today = o.today ?? 1, r = o.r ?? 13 * _ui_S, gap = o.gap ?? r * 2.7, x0 = x - (n - 1) * gap / 2;
  if (o.capsule) { const k = pop(lt, 0, .2); if (k > 0) { _ui_push(ctx, x, y, k, 1); _ui_glass(ctx, x0 - r * 1.7, y - r * 1.55, (n - 1) * gap + r * 3.4, r * 3.1, { r: r * 1.55 }); ctx.restore(); } }
  for (let i = 0; i < n; i++) {
    const k = pop(lt, (o.t0 ?? 0) + i * (o.stagger ?? 1 / 30), .2); if (k <= 0) continue;
    const isT = i === today - 1, done = i < today - 1, c = done ? '#3BD16F' : isT ? '#FF9A1F' : '#5B6378';
    const rr = r * k * (isT ? 1.12 + .08 * Math.sin(lt * 9) : 1), px = x0 + i * gap;
    if (isT) { circle(ctx, px, y, rr * 1.6); ctx.fillStyle = 'rgba(255,170,40,.28)'; ctx.fill(); }
    if (o.shape === 'pip') rrect(ctx, px - rr * .8, y - rr, rr * 1.6, rr * 2, rr * .45); else circle(ctx, px, y, rr);
    ctx.fillStyle = _ui_grad(ctx, y - rr, y + rr, lighten(c, .25), darken(c, .08)); ctx.fill();
    ctx.lineWidth = Math.max(2 * U, rr * .28); ctx.strokeStyle = INK; ctx.stroke();
    if (done || isT) { ellipse(ctx, px - rr * .3, y - rr * .38, rr * .32, rr * .18, -.5); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill(); }
  }
}
// UI.progressDots(ctx, lt, {n: 5, today: 3, x, y, r, gap, capsule, shape:'pip'|'dot', stagger}) done = green, today = orange (pulses), rest grey
UI.progressDots = function (ctx, lt, o = {}) { _ui_scr(ctx); if (lt < 0) return; _ui_dots(ctx, lt, o.x ?? CX, o.y ?? H * .08, o); };

// ---------- DAY card ----------
UI.dayCardDur = 1.1;                                          // brush card length (s): hide captions this long
// UI.levelPatch(ctx, lt, {level: 2, title: 'LEVEL', name: 'BED BOUNCE', of: 5, x, y, col, dur 1.1})  (v10, Curious Patch's own title)
//   A sewn fabric patch slaps onto the top-left corner: it drops in rotated, stitches run round its edge, a button
//   pins it, the number pops, a row of small patches shows progress. Sits above the face line, never on a face.
UI.levelPatchDur = 1.1;
UI.levelPatch = function (ctx, lt, o = {}) {
  if (lt < 0) return;
  _ui_scr(ctx);
  const dur = o.dur ?? UI.levelPatchDur; if (lt >= dur) return;
  const S = _ui_S, w = (o.w ?? 430) * S, h = w * .44, x = o.x ?? 60 * S, y = o.y ?? H * .17, col = o.col || '#3C6FD8';
  const inK = backOut(clamp(lt / .16), 2.2), outK = easeIn(clamp((lt - dur + .14) / .14));
  const rot = lerp(-.32, -.06, inK) + outK * .2, sc = inK * (1 - outK * .4);
  ctx.save(); ctx.globalAlpha *= 1 - outK;
  ctx.translate(x + w / 2, y + h / 2 - outK * 60 * S); ctx.rotate(rot); ctx.scale(sc, sc); ctx.translate(-w / 2, -h / 2);
  _ui_box(ctx, 0, 0, w, h, col, { r: h * .22, lw: 6 * S, gloss: .22, dy: 8 * S, tag: 'level' });
  // running stitch round the edge, sewn on over the first 0.35 s
  const sk = clamp(lt / .35), per = 2 * (w + h) - 4 * h * .22;
  ctx.save(); ctx.setLineDash([16 * S, 11 * S]); ctx.lineDashOffset = 0; ctx.lineWidth = 4.5 * S; ctx.strokeStyle = '#FFE9A8';
  rrect(ctx, 14 * S, 14 * S, w - 28 * S, h - 28 * S, h * .16);
  ctx.setLineDash([16 * S * sk, 11 * S + 16 * S * (1 - sk)]); ctx.stroke(); ctx.restore();
  // star patch medallion with the number
  const mx = h * .56, my = h * .5, nk = backOut(clamp((lt - .12) / .16), 2.6);
  ctx.save(); ctx.translate(mx, my); ctx.scale(nk, nk);
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? h * .24 : h * .44; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath();
  ctx.fillStyle = '#FFC93C'; ctx.fill(); ctx.lineWidth = 6 * S; ctx.strokeStyle = '#7A4A00'; ctx.lineJoin = 'round'; ctx.stroke();
  _ui_text(ctx, String(o.level ?? 1), 0, h * .03, h * .42, { fill: '#5A3300', sw: 0, font: TITLE });
  ctx.restore();
  _ui_text(ctx, String(o.title ?? 'LEVEL').toUpperCase(), h * 1.08, h * .34, h * .26, { fill: '#FFFFFF', sw: h * .06, font: TITLE, align: 'left' });
  if (o.name) _ui_text(ctx, String(o.name).toUpperCase(), h * 1.08, h * .64, h * .17, { fill: '#FFE9A8', sw: h * .04, weight: 700, align: 'left' });
  // progress: small square patches, done ones filled
  const n = o.of ?? 5; for (let i = 0; i < n; i++) { const px = h * 1.08 + i * h * .19, on = i < (o.level ?? 1); rrect(ctx, px, h * .8, h * .14, h * .1, h * .03); ctx.fillStyle = on ? '#FFC93C' : 'rgba(255,255,255,.3)'; ctx.fill(); }
  // the button that pins it
  ctx.beginPath(); ctx.arc(w - h * .2, h * .2, h * .08, 0, TAU); ctx.fillStyle = '#FF5E7A'; ctx.fill(); ctx.lineWidth = 3 * S; ctx.strokeStyle = '#7A1C2E'; ctx.stroke();
  ctx.restore();
};
// UI.dayCardLen(o) -> seconds the card is on screen for these options (brush 1.1, plate 2.5)
UI.dayCardLen = (o = {}) => o.style === 'plate' ? (o.dur ?? 2.5) : (o.dur ?? UI.dayCardDur);
const _ui_NUMW = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN', 'TWENTY'];
// UI.dayCard(ctx, lt, {day: 3, title: 'DAY', sub, dots: 5, today, col, x, y, size, rot, style: 'brush'|'plate', icon, dur})
//   brush (shorts, measured S5): letters 1/frame, numeral 2x for 2 frames, ring pulse, 6-frame underline, 1.1 s.
//   plate (long-form, L6): dark plate + medallion + ribbon sub + pips, ~2.5 s. Duration: UI.dayCardLen(o).
UI.dayCard = function (ctx, lt, o = {}) {
  if (lt < 0) return;
  _ui_scr(ctx);
  if (o.style === 'plate') return _ui_dayPlate(ctx, lt, o);
  const F = 1 / 30, dur = o.dur ?? UI.dayCardDur;
  if (lt >= dur) return;
  const title = String(o.title ?? 'DAY').toUpperCase(), num = String(o.day ?? 1);
  const size = o.size ?? _ui_pick(190, 150) * U;
  const x0 = o.x ?? W * _ui_pick(.08, .07), y0 = o.y ?? H * _ui_pick(.31, .26);
  const col = o.col || '#FFD93B';
  const nL = title.length, tNum = (nL + 1) * F, tSet = tNum + 2 * F, tLine = tSet + 2 * F, dLine = 6 * F, tOut = dur - 3 * F;
  const outK = clamp((lt - tOut) / (3 * F));
  ctx.save();
  ctx.globalAlpha *= 1 - outK * .85;
  if (outK > 0) ctx.filter = `blur(${(outK * 9 * U).toFixed(1)}px)`;
  ctx.translate(x0, y0); ctx.rotate(o.rot ?? -.035);
  ctx.font = _ui_font(size, LUCKY, 400);
  const ws = [...title].map(c => ctx.measureText(c).width * .96), gap = size * .22, nw = ctx.measureText(num).width;
  const tw = ws.reduce((a, b) => a + b, 0), total = tw + gap + nw;
  const fillG = _ui_grad(ctx, -size * .4, size * .36, lighten(col, .45), col, darken(col, .1)), sw = size * .12;
  const glyph = (c, cx, cy, s, r) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(r); ctx.scale(s, s);
    ctx.font = _ui_font(size, LUCKY, 400); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = sw; ctx.strokeStyle = 'rgba(40,18,30,.35)'; ctx.strokeText(c, size * .04, size * .1);
    ctx.strokeStyle = INK; ctx.strokeText(c, 0, size * .05); ctx.fillStyle = fillG; ctx.fillText(c, 0, size * .05);
    ctx.restore();
  };
  // progress dots above the title (green done, orange today)
  if (o.dots) _ui_dots(ctx, lt - tLine, size * .14 + ((o.dots - 1) * size * .27) / 2, -size * .8, { n: o.dots, today: o.today ?? o.day ?? 1, r: size * .095, gap: size * .27 });
  // letters write on one per frame, landing with a 1-frame overshoot
  let cx = 0;
  for (let i = 0; i < nL; i++) {
    const ti = i * F;
    if (lt >= ti) glyph(title[i], cx + ws[i] / 2, (hash1(i + 3) - .5) * size * .06, lt - ti < F ? 1.16 : 1, (hash1(i + 9) - .5) * .1);
    cx += ws[i];
  }
  // numeral: slams at ~2x for 2 frames, then settles with a ring pulse and spark ticks
  const nx = tw + gap + nw / 2;
  if (lt >= tNum) {
    const sc = lt < tSet ? 2.05 : 1 + .1 * jiggle(lt, tSet, 5, .45);
    glyph(num, nx, 0, sc, lt < tSet ? .1 : .03);
    _ui_ring(ctx, nx, size * .02, size * .95, (lt - tSet) / (6 * F), '#FFE45C', 7 * U);
    _ui_burst(ctx, nx, size * .02, size * .62, size * 1.02, (lt - tSet) / (6 * F), 10, '#FFE45C', 5 * U, .2);
  }
  // underline swoosh draws left to right over 6 frames
  const pk = easeOut(clamp((lt - tLine) / dLine));
  if (pk > 0) {
    const N = 36, pts = [];
    for (let i = 0; i <= N * pk; i++) {
      const u = i / N; const hook = u > .86 ? Math.pow((u - .86) / .14, 2) * size * .2 : 0;
      pts.push([lerp(-size * .06, total + size * .1, u), size * .62 + Math.sin(u * Math.PI) * size * .05 - u * size * .04 - hook, size * .085 * (.3 + .7 * Math.sin(Math.PI * Math.min(1, u * 1.05 + .02)))]);
    }
    for (const pass of [0, 1]) for (let i = 1; i < pts.length; i++) {
      const [x1, y1] = pts[i - 1], [x2, y2, th] = pts[i];
      seg(ctx, x1, y1, x2, y2, pass ? th : th + sw * .75, pass ? col : INK);
    }
  }
  // subtitle ribbon
  if (o.sub) {
    const k = pop(lt, tLine + 3 * F, .2);
    if (k > 0) { const rw = Math.max(total * .8, _ui_tw(ctx, o.sub, size * .26, TITLE, 400) + size * .5); _ui_push(ctx, total / 2, size * 1.02, k, 1, .02); _ui_ribbon(ctx, total / 2, size * 1.02, rw, size * .44, o.subCol || '#E8364F', o.sub, { lw: 4 * U }); ctx.restore(); }
  }
  ctx.restore();
};
function _ui_dayPlate(ctx, lt, o) {
  const dur = o.dur ?? 2.5; if (lt >= dur) return;
  const S = U * (o.scale || 1) * _ui_pick(1.5, 1.4), cx = o.x ?? CX, cy = o.y ?? H * _ui_pick(.24, .2), col = o.col || '#3DDC84';
  const word = o.word === false ? String(o.day ?? 1) : (_ui_NUMW[o.day ?? 1] || String(o.day));
  const label = `${String(o.title ?? 'DAY').toUpperCase()} ${word}`;
  const ph = 96 * S, fs = ph * .58, tw = _ui_tw(ctx, label, fs, TITLE, 400), pw = tw + ph * 2.1;
  const q = clamp((lt - (dur - .15)) / .15);
  const kp = clamp(lt / .12);
  ctx.save(); ctx.globalAlpha *= (1 - q) * clamp(lt / .05);
  ctx.translate(cx, cy); ctx.scale(lerp(1.22, 1, backOut(kp)) * (1 - .15 * q), lerp(.25, 1, easeOut(kp)) * (1 - .15 * q));
  // pips above
  if (o.dots) _ui_dots(ctx, lt - .3, ph * .3, -ph * .78, { n: o.dots, today: o.today ?? o.day ?? 1, r: ph * .085, gap: ph * .24, capsule: true, shape: 'pip' });
  // plate
  _ui_box(ctx, -pw / 2, -ph / 2, pw, ph, '#2E3446', { r: ph * .26, lw: 6 * S, hi: .18, lo: .12 });
  rrect(ctx, -pw / 2 + 5 * S, -ph / 2 + 5 * S, pw - 10 * S, ph - 10 * S, ph * .22); ctx.lineWidth = 4.5 * S; ctx.strokeStyle = col; ctx.stroke();
  _ui_text(ctx, label, ph * .42, 0, fs, { fill: '#fff', sw: fs * .16, font: TITLE, shadow: true });
  // ribbon sub grows out from the centre
  if (o.sub) {
    const rk = easeOut(clamp((lt - .1) / .14));
    if (rk > 0) { const rw = Math.max(pw * .55, _ui_tw(ctx, o.sub, ph * .24, TITLE, 400) + ph); _ui_ribbon(ctx, ph * .42, ph * .62, rw * rk, ph * .42, o.subCol || '#D8283F', o.sub, { lw: 3.5 * S, textK: clamp((lt - .2) / .06) }); }
  }
  // medallion
  const mk = pop(lt, .1, .22);
  if (mk > 0) {
    const mx = -pw / 2 + ph * .34, mr = ph * .62 * mk;
    circle(ctx, mx, 0, mr); ctx.fillStyle = _ui_grad(ctx, -mr, mr, '#3A4256', '#20242F'); ctx.fill(); ctx.lineWidth = 6 * S; ctx.strokeStyle = INK; ctx.stroke();
    circle(ctx, mx, 0, mr * .84); ctx.lineWidth = 5 * S; ctx.strokeStyle = col; ctx.stroke();
    circle(ctx, mx, 0, mr * .72); ctx.fillStyle = o.medal || '#8C2B3A'; ctx.fill();
    _ui_icon(ctx, o.icon || 'lock', mx, mr * .04, mr * .5);
  }
  ctx.restore();
}

// ---------- typewriter ----------
// parses '*word*' highlight markup; wraps at maxW; reveals n chars; draws a block cursor
function _ui_type(ctx, lt, text, x, y, o = {}) {
  const size = o.size ?? 40 * _ui_S, font = o.font || UIF, wt = o.weight ?? (font === TITLE || font === LUCKY ? 400 : 700), lh = o.lh ?? size * 1.28;
  const chars = []; let hl = false;
  for (const c of String(text)) { if (c === '*') { hl = !hl; continue; } chars.push({ c, hl }); }
  const total = chars.length, cps = o.cps ?? 18;
  const n = o.n ?? clamp(Math.floor((lt - (o.t0 || 0)) * cps), 0, total);
  ctx.font = _ui_font(size, font, wt);
  // wrap whole text (so lines never jump while typing)
  const lines = [[]]; let lineW = 0, word = [], wordW = 0;
  const flush = () => { if (o.maxW && lineW + wordW > o.maxW && lines[lines.length - 1].length) { while (lines[lines.length - 1].length && lines[lines.length - 1][lines[lines.length - 1].length - 1].c === ' ') lines[lines.length - 1].pop(); lines.push([]); lineW = 0; } lines[lines.length - 1].push(...word); lineW += wordW; word = []; wordW = 0; };
  chars.forEach((ch, i) => { ch.i = i; ch.w = ctx.measureText(ch.c).width; word.push(ch); wordW += ch.w; if (ch.c === ' ') flush(); });
  flush();
  const fill = o.col || '#fff', hlc = o.hl || '#FFD93B', sw = o.sw ?? 0;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  let cur = null, maxLW = 0;
  lines.forEach((ln, li) => {
    const lw = ln.reduce((a, c) => a + c.w, 0); maxLW = Math.max(maxLW, lw);
    let px = o.align === 'center' ? x - lw / 2 : o.align === 'right' ? x - lw : x; const py = y + li * lh + size * .04;
    for (const ch of ln) {
      if (ch.i < n) {
        if (sw) { ctx.lineWidth = sw; ctx.strokeStyle = o.stroke || INK; ctx.strokeText(ch.c, px, py); }
        ctx.fillStyle = ch.hl ? hlc : fill; ctx.fillText(ch.c, px, py);
        cur = [px + ch.w, py];
      }
      px += ch.w;
    }
    if (!cur && li === 0) cur = [o.align === 'center' ? x - lw / 2 : x, py];
  });
  const done = n >= total, tDone = (o.t0 || 0) + total / cps;
  if (o.cursor !== false && cur && (!done || Math.floor((lt - tDone) / .5) % 2 === 0)) {
    rrect(ctx, cur[0] + size * .06, cur[1] - size * .46, size * .5, size * .9, size * .08); ctx.fillStyle = o.cursorCol || '#FFD23F'; ctx.fill();
  }
  return { n, done, w: maxLW, h: lines.length * lh, lines: lines.length };
}
// UI.typewriter(ctx, lt, text, x, y, {cps: 18, t0, size, col, hl: '#FFD93B' for *marked* words, font, align, maxW, lh, cursor, cursorCol, sw}) -> {n, done, w, h}
UI.typewriter = function (ctx, lt, text, x, y, o = {}) { _ui_scr(ctx); return _ui_type(ctx, lt, text, x, y, o); };

// ---------- chat log ----------
const _ui_ucol = name => _ui_UCOL[[...String(name || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % _ui_UCOL.length];
// UI.chat(ctx, lt, {lines: [{user, text, col, t, cps (types on in the log), sys}], x, y, w, rows: 5, size, typing: {text, t0, cps: 16, user, post}, input: true, placeholder})
//   dark translucent log top-left; new lines slide up in 0.16 s; typing shows in the input row with a yellow block cursor
UI.chat = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .18, .12); if (!v) return;
  const S = _ui_S * (o.scale || 1);
  const x = o.x ?? 20 * S, y = o.y ?? _ui_pick(104, 80) * S, w = o.w ?? W * _ui_pick(.6, .3);
  const fs = o.size ?? 28 * S, lh = fs * 1.3, pad = 16 * S, rows = o.rows ?? 5, ih = o.input === false ? 0 : fs * 1.8;
  const h = pad * 2 + rows * lh + (ih ? ih + pad * .4 : 0);
  _ui_push(ctx, x, y, lerp(.9, 1, v.s > 1 ? 1 : v.s), v.a);
  _ui_glass(ctx, x, y, w, h);
  const ty = o.typing;
  const L = (o.lines || []).map((l, i) => Object.assign({ i }, l)).filter(l => (l.t ?? 0) <= lt);
  if (ty && ty.post != null && lt >= ty.post) L.push({ user: ty.user || 'You', text: ty.text, col: ty.col || '#FFD23F', t: ty.post, i: 1e4 });
  L.sort((a, b) => (a.t ?? 0) - (b.t ?? 0) || a.i - b.i);
  const maxW = w - pad * 2, disp = [];
  for (const l of L) {
    const u = l.user ? l.user + ': ' : '', uw = u ? _ui_tw(ctx, u, fs, UIF, 700) : 0, head = disp.length;
    const n = l.cps ? clamp(Math.floor((lt - (l.t ?? 0)) * l.cps), 0, l.text.length) : 1e9; let cc = 0;
    _ui_wrap(ctx, l.text, maxW, fs, UIF, 600, uw).forEach((s, j) => { const vis = clamp(n - cc, 0, s.length); disp.push({ u: j ? '' : u, uw: j ? 0 : uw, col: l.col || _ui_ucol(l.user), s: s.slice(0, vis), t: l.t ?? 0, sys: l.sys, head, cur: l.cps && n - cc >= 0 && n - cc <= s.length && (n < l.text.length || Math.floor(lt / .5) % 2 === 0) }); cc += s.length + 1; });
  }
  const newest = L.length ? L[L.length - 1] : null, age = newest ? lt - (newest.t ?? 0) : 9;
  const nNew = newest ? Math.min(rows, disp.filter(d => d.t === (newest.t ?? 0)).length) : 0;
  const e = easeOut(clamp(age / .16)), slide = (1 - e) * lh * nNew, extra = e < 1 ? nNew : 0;
  const i0 = Math.max(0, disp.length - rows - extra), sIdx = disp.length - rows;   // sIdx: first row of the settled window
  ctx.save(); rrect(ctx, x + 3 * S, y + 3 * S, w - 6 * S, rows * lh + pad * 1.6, 14 * S); ctx.clip();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (let i = i0; i < disp.length; i++) {
    const d = disp[i], py = y + pad + (rows - (disp.length - i)) * lh + lh / 2 + slide;
    let a = (i < sIdx || d.head < sIdx) ? 1 - e : 1;            // rows scrolling out (or orphaned) fade away
    if (newest && d.t === (newest.t ?? 0)) a *= clamp(age / .1);
    if (a <= 0) continue;
    ctx.save(); ctx.globalAlpha *= a;
    let px = x + pad;
    if (d.u) { ctx.font = _ui_font(fs, UIF, 700); ctx.lineWidth = fs * .16; ctx.strokeStyle = 'rgba(10,8,20,.7)'; ctx.strokeText(d.u, px, py); ctx.fillStyle = d.col; ctx.fillText(d.u, px, py); px += d.uw; }
    ctx.font = _ui_font(fs, UIF, 600); ctx.lineWidth = fs * .16; ctx.strokeStyle = 'rgba(10,8,20,.7)'; ctx.strokeText(d.s, px, py); ctx.fillStyle = d.sys ? '#FFD93B' : '#fff'; ctx.fillText(d.s, px, py);
    if (d.cur) { const cw = ctx.measureText(d.s).width; rrect(ctx, px + cw + fs * .08, py - fs * .45, fs * .5, fs * .9, fs * .08); ctx.fillStyle = '#FFD23F'; ctx.fill(); }
    ctx.restore();
  }
  ctx.restore();
  if (ih) {
    const fx = x + pad * .6, fy = y + h - pad * .6 - ih, fw = w - pad * 1.2;
    rrect(ctx, fx, fy, fw, ih, ih * .32); ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.fill();
    const typing = ty && lt >= (ty.t0 ?? 0) && (ty.post == null || lt < ty.post);
    ctx.save(); rrect(ctx, fx, fy, fw - ih, ih, ih * .32); ctx.clip();
    if (typing) {
      const cps = ty.cps ?? 16, n = clamp(Math.floor((lt - (ty.t0 ?? 0)) * cps), 0, ty.text.length), str = ty.text.slice(0, n);
      const tw = _ui_tw(ctx, str, fs * .92, UIF, 600), off = Math.min(0, fw - ih * 1.6 - tw);
      _ui_type(ctx, 0, str, fx + ih * .4 + off, fy + ih / 2, { n, size: fs * .92, weight: 600, cps: 1e9, t0: -1, cursor: n < ty.text.length || Math.floor(lt / .5) % 2 === 0 });
    } else _ui_text(ctx, o.placeholder ?? 'Say something...', fx + ih * .4, fy + ih / 2, fs * .88, { fill: 'rgba(255,255,255,.5)', align: 'left', weight: 600 });
    ctx.restore();
    const sk = ty && ty.post != null && lt >= ty.post - .08 && lt < ty.post + .1 ? .82 : 1;
    circle(ctx, fx + fw - ih * .5, fy + ih / 2, ih * .34 * sk); ctx.fillStyle = typing ? '#fff' : 'rgba(255,255,255,.75)'; ctx.fill();
    pathPts(ctx, [[fx + fw - ih * .62, fy + ih * .36], [fx + fw - ih * .36, fy + ih * .5], [fx + fw - ih * .62, fy + ih * .64]]); ctx.fillStyle = '#2A3050'; ctx.fill();
  }
  ctx.restore();
};

// ---------- counters ----------
function _ui_rollW(ctx, str, size, font = TITLE) {
  ctx.font = _ui_font(size, font, font === TITLE || font === LUCKY ? 400 : 800);
  let dw = 0; for (let d = 0; d < 10; d++) dw = Math.max(dw, ctx.measureText(String(d)).width);
  return [...str].reduce((a, c) => a + (/\d/.test(c) ? dw : ctx.measureText(c).width), 0);
}
// UI.counter(ctx, lt, {icon: 'coin'|'gem'|'robuxLike'|'heart'|'follower'|'burger'|'skull'|fn, label, value (number | fn(lt) | [[t, v]...]),
//   from, to, t0, t1, ease, x, y, align: 'right'|'left'|'center', style: 'pill'|'board', big, col, fmt, prefix, suffix, gold, plus, scale, out})
//   counts with an odometer roll; the pill grows 7 % while rolling, bumps 1.15x on each step, shows a +N floater,
//   turns gold with a ring + sparkles when it lands (gold: true) or passes a threshold (gold: number). big: the "1,000,000" card.
UI.counter = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .22, .14); if (!v) return;
  const src = o.value !== undefined ? o.value : o.steps ? o.steps : ('to' in o) ? { from: o.from ?? 0, to: o.to, t0: o.t0 ?? 0, t1: o.t1 ?? 1, ease: o.ease } : 0;
  const f = t => _ui_val(src, t);
  const fm = o.fmt || (n => (o.prefix || '') + fmt(Math.floor(n + 1e-6)) + (o.suffix || ''));
  const val = f(lt), str = fm(val), ch = _ui_change(f, fm, lt), rate = (val - f(lt - 1 / FPS)) * FPS;
  const final = 'to' in o ? o.to : Array.isArray(src) && src.length ? src[src.length - 1][1] : null;
  let gAge = -1;
  if (o.gold === true && final != null && val >= final - 1e-9) gAge = 'to' in o ? lt - (o.t1 ?? 1) : ch.age;
  else if (typeof o.gold === 'number' && val >= o.gold) gAge = ch.age;
  if (o.big) return _ui_counterBig(ctx, lt, o, v, { val, str, ch, rate, final, gAge, fm });
  const S = _ui_S * (o.scale || 1), board = o.style === 'board', h = (board ? 92 : 66) * S;
  const x = o.x ?? W - 26 * S, y = o.y ?? H * _ui_pick(.05, .065) + (board ? 10 * S : 0), align = o.align || 'right';
  const label = o.label ? String(o.label).toUpperCase() : '';
  const lfs = h * (board ? .2 : .3), vfs = h * (board ? .44 : .54);
  const lw_ = label && !board ? _ui_tw(ctx, label, lfs, UIF, 700) + h * .16 : 0;
  const vw = Math.max(_ui_rollW(ctx, str, vfs), final != null ? _ui_rollW(ctx, fm(final), vfs) : 0, board && label ? _ui_tw(ctx, label, lfs, UIF, 700) : 0);
  const padL = o.icon ? (board ? h * 1.02 : h * .98) : h * .4, padR = h * .4, pw = padL + lw_ + vw + padR;
  // v10.1 UI_CLIPPING: keep the pill (with its 1.15x bump and gold glow) inside the frame whatever the value
  const mgp = 14 * S, px = clamp(align === 'left' ? x : align === 'center' ? x - pw / 2 : x - pw, mgp + pw * .1, W - mgp - pw * 1.1);
  const bump = ch.rolling ? 1.07 : ch.age < 1 ? 1 + .15 * jiggle(ch.age, 0, 4, .32) : 1;
  const fk = ch.rolling ? 1 : clamp(1 - ch.age / .3), loss = ch.delta < 0;
  _ui_push(ctx, px + pw / 2, y, v.s * bump, v.a);
  const base = o.col || (board ? '#2B47B8' : 'rgba(22,26,52,.9)');
  if (gAge >= 0) { rrect(ctx, px - 6 * S, y - h / 2 - 6 * S, pw + 12 * S, h + 12 * S, board ? h * .3 : h / 2 + 6 * S); ctx.fillStyle = 'rgba(255,205,60,.35)'; ctx.fill(); }
  _ui_box(ctx, px, y - h / 2, pw, h, base, { r: board ? h * .22 : h / 2, lw: 4 * S, rim: true, gloss: board ? .18 : false, dy: 5 * S });
  if (fk > 0 || gAge >= 0) {
    rrect(ctx, px, y - h / 2, pw, h, board ? h * .22 : h / 2);
    ctx.lineWidth = 5 * S; ctx.strokeStyle = gAge >= 0 ? '#FFC93C' : rgba(loss ? '#FF4A5E' : '#FFD23F', Math.max(fk, 0)); ctx.stroke();
    if (fk > 0 && !(gAge >= 0)) { ctx.save(); ctx.globalAlpha *= fk * .45; rrect(ctx, px - 4 * S, y - h / 2 - 4 * S, pw + 8 * S, h + 8 * S, board ? h * .26 : h / 2 + 4 * S); ctx.lineWidth = 7 * S; ctx.strokeStyle = loss ? '#FF5A6E' : '#FFE27A'; ctx.stroke(); ctx.restore(); }
  }
  if (o.icon) {
    if (board) { rrect(ctx, px + h * .14, y - h * .36, h * .72, h * .72, h * .18); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill(); _ui_icon(ctx, o.icon, px + h * .5, y, h * .3); }
    else _ui_icon(ctx, o.icon, px + h * .42, y, h * .5);
  }
  const tx = px + padL;
  if (board) {
    if (label) _ui_text(ctx, label, tx, y - h * .24, lfs, { fill: 'rgba(255,255,255,.85)', align: 'left', weight: 700 });
    _ui_roll(ctx, str, val, rate, tx, y + (label ? h * .1 : 0), vfs, { align: 'left', fill: o.vcol || '#fff', sw: vfs * .12 });
  } else {
    if (label) _ui_text(ctx, label, tx, y, lfs, { fill: o.lcol || 'rgba(255,255,255,.92)', align: 'left', weight: 700 });
    _ui_roll(ctx, str, val, rate, tx + lw_, y, vfs, { align: 'left', fill: o.vcol || (gAge >= 0 ? '#FFD93B' : '#fff'), sw: vfs * .12 });
  }
  if (gAge >= 0) {
    const cxp = px + pw / 2, rr = Math.min(pw * .7, (Math.min(cxp, W - cxp) - 12 * U) / 1.32);
    _ui_ring(ctx, cxp, y, rr, gAge / .45, '#FFD23F', 6 * S, h / pw * 1.6 * (pw * .7 / rr));
    _ui_sparkles(ctx, cxp, y, Math.min(pw * .58, (Math.min(cxp, W - cxp) - 30 * U) / 1.15 - 15 * S), h * .95, lt, 7, 3, '#FFF3B0', 15 * S);
  }
  ctx.restore();
  if (o.plus !== false && ch.age < .7 && !ch.rolling && ch.isolated && ch.delta) {
    const k = ch.age / .7, s = (ch.delta > 0 ? '+' : '-') + fmt(Math.abs(ch.delta));
    ctx.save(); ctx.globalAlpha *= v.a * (1 - easeIn(k));
    const fx = align === 'left' ? px + pw + h * .15 : px - h * .12;
    _ui_text(ctx, s, fx, y - h * .1 - easeOut(k) * h * .7, h * .46 * (1 + .25 * (1 - clamp(k * 5))), { fill: ch.delta > 0 ? '#5CFF7A' : '#FF4A5E', sw: h * .11, font: TITLE, align: align === 'left' ? 'left' : 'right' });
    ctx.restore();
  }
};
function _ui_counterBig(ctx, lt, o, v, d) {
  const S = _ui_S * (o.scale || 1), w = o.w ?? W * _ui_pick(.8, .4), h = o.h ?? w * .24;
  const g = d.gAge >= 0, gk = g ? clamp(d.gAge / .1) : 0, al = o.align || 'center', mg = 48 * U, room = w * 1.16 / 2;
  // v10.1 UI_CLIPPING: the landing ring and the confetti stay inside the frame too (they spilled past the edges)
  // (the ring grows to 1.15 r and rides the 1.12 bump, hence the 1.32)
  let ringR = w * .72, spread = w * .55;      // (sized once cx is known, below)
  let cx = o.x ?? CX; if (al === 'right') cx -= w / 2; else if (al === 'left') cx += w / 2;
  cx = mg + room >= CX ? CX : clamp(cx, mg + room, W - mg - room);   // a card wider than the margins sits centred
  { const edge = Math.min(cx, W - cx); ringR = Math.min(ringR, (edge - 24 * U) / 1.32); spread = Math.min(spread, (edge - 30 * U) / 1.5); }
  const cy = o.y ?? H * _ui_pick(.2, .2);
  const bump = g ? 1 + .12 * jiggle(d.gAge, 0, 4, .3) : d.ch.rolling ? 1.03 : 1;
  if (g && d.gAge < .9) { // confetti burst behind
    ctx.save();
    for (let i = 0; i < 22; i++) {
      const a = hash1(i * 3.1) * TAU, sp = (.5 + hash1(i * 7.7)) * spread, k = d.gAge / .9;
      const px = cx + Math.cos(a) * sp * easeOut(k), py = cy + Math.sin(a) * sp * .55 * easeOut(k) + k * k * 80 * S;
      ctx.globalAlpha = v.a * (1 - k); ctx.fillStyle = ['#FFD23F', '#FF5FA8', '#3ED6FF', '#5CFF7A', '#fff'][i % 5];
      ctx.save(); ctx.translate(px, py); ctx.rotate(a + k * 8); ctx.fillRect(-7 * S, -4 * S, 14 * S, 8 * S); ctx.restore();
    }
    ctx.restore();
  }
  _ui_push(ctx, cx, cy, v.s * bump, v.a);
  if (g) _ui_ring(ctx, cx, cy, ringR, d.gAge / .5, '#FFC93C', 9 * S, h / w * 1.9 * (w * .72 / ringR));
  if (g) { rrect(ctx, cx - w / 2 - 9 * S, cy - h / 2 - 9 * S, w + 18 * S, h + 18 * S, h * .34); ctx.fillStyle = `rgba(255,201,60,${.45 * gk})`; ctx.fill(); }
  _ui_box(ctx, cx - w / 2, cy - h / 2, w, h, gk ? mixc('#FFFFFF', '#FFD447', gk) : '#FFFFFF', { r: h * .28, lw: 5 * S, gloss: .5 });
  if (g) { rrect(ctx, cx - w / 2, cy - h / 2, w, h, h * .28); ctx.lineWidth = 5 * S; ctx.strokeStyle = '#E39A00'; ctx.stroke(); }
  _ui_icon(ctx, o.icon || 'eye', cx - w / 2 + h * .52, cy, h * .3);
  _ui_roll(ctx, d.str, d.val, d.rate, cx + h * .3, cy - (o.label ? h * .07 : 0), h * .5, { fill: gk > .5 ? '#5A3300' : INK, sw: 0, align: 'center' });
  if (o.label) _ui_text(ctx, o.label, cx + h * .3, cy + h * .33, h * .2, { fill: gk > .5 ? '#7A4A00' : '#8B8595', weight: 600 });
  if (g) _ui_sparkles(ctx, cx, cy, Math.min(w * .56, (Math.min(cx, W - cx) - 40 * U) / 1.12 - 22 * S), h * .9, lt, 10, 5, '#FFF8D0', 22 * S);
  ctx.restore();
}

// ---------- nameplate ----------
// UI.nameplate(ctx, x, y, name, {style: 'text'|'pill'|'white', size, col, lt, out, icon, tag, tagCol, health, a, scale})
//   (x, y) = bottom centre of the tag (put it just above the head: toScreen(cam, headX, headTop)). lt given -> pops in.
UI.nameplate = function (ctx, x, y, name, o = {}) {
  _ui_scr(ctx);
  const v = o.lt != null ? _ui_vis(o.lt, o, .2, .12) : { s: 1, a: 1 }; if (!v) return;
  const S = _ui_S * (o.scale || 1), fs = o.size ?? 34 * S, style = o.style || 'text';
  const tw = _ui_tw(ctx, name, fs, UIF, 700), iw = o.icon ? fs * 1.1 : 0;
  _ui_push(ctx, x, y, v.s, v.a * (o.a ?? 1));
  const cy = y - fs * (style === 'text' ? .62 : .85);
  if (style !== 'text') {
    const pw = tw + iw + fs * 1.1, ph = fs * 1.45;
    if (style === 'white') _ui_box(ctx, x - pw / 2, cy - ph / 2, pw, ph, '#FFFFFF', { r: ph / 2, lw: 3.5 * S, dy: 4 * S });
    else _ui_glass(ctx, x - pw / 2, cy - ph / 2, pw, ph, { r: ph / 2 });
    _ui_text(ctx, name, x + iw / 2, cy, fs, { fill: style === 'white' ? INK : (o.col || '#fff'), weight: 700 });
  } else _ui_text(ctx, name, x + iw / 2, cy, fs, { fill: o.col || '#fff', sw: fs * .26, weight: 700, shadow: 'rgba(20,10,30,.3)' });
  if (o.icon) _ui_icon(ctx, o.icon, x - tw / 2 - iw * .1, cy, fs * .5);
  if (o.tag) { const tfs = fs * .62, tww = _ui_tw(ctx, o.tag, tfs, TITLE, 400) + tfs; _ui_box(ctx, x - tww / 2, cy - fs * 1.62, tww, tfs * 1.4, o.tagCol || '#FFC93C', { r: tfs * .7, lw: 3 * S, drop: false }); _ui_text(ctx, o.tag, x, cy - fs * 1.62 + tfs * .7, tfs, { fill: '#fff', sw: tfs * .18, font: TITLE }); }
  if (o.health != null) {
    const hw = Math.max(tw * 1.1, fs * 5), hh = fs * .38, hk = clamp(o.health), hy = y + fs * .05;
    rrect(ctx, x - hw / 2, hy, hw, hh, hh / 2); ctx.fillStyle = 'rgba(20,16,30,.8)'; ctx.fill();
    if (hk > 0) { rrect(ctx, x - hw / 2, hy, hw * hk, hh, hh / 2); ctx.fillStyle = hk > .5 ? '#3BD16F' : hk > .25 ? '#FFC93C' : '#FF3B5C'; ctx.fill(); }
    rrect(ctx, x - hw / 2, hy, hw, hh, hh / 2); ctx.lineWidth = 3 * S; ctx.strokeStyle = INK; ctx.stroke();
  }
  ctx.restore();
};

// ---------- timers ----------
const _ui_tfmt = (s, f = 'auto') => {
  s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, p = n => String(n).padStart(2, '0');
  if (f === 's') return s + 's'; if (f === 'n') return String(s);
  if (f === 'hh:mm:ss' || (f === 'auto' && h)) return `${p(h)}:${p(m)}:${p(x)}`;
  return `${f === 'mm:ss' ? p(m) : m}:${p(x)}`;
};
function _ui_timeState(lt, o) {
  const rate = o.rate ?? 1, el = Math.max(0, lt - (o.t0 || 0)) * rate, secs = o.secs ?? 10;
  const rem = o.up ? secs + el : Math.max(0, secs - el), shown = o.up ? Math.floor(rem + 1e-6) : Math.ceil(rem - 1e-6);
  const ph = ((el - (o.up ? 0 : secs % 1)) % 1 + 1) % 1, tickAge = rate <= 6 ? ph / rate : 9;
  const urgent = !o.up && (o.urgent === true || (typeof o.urgent === 'number' && rem <= o.urgent));
  return { rem, shown, tickAge, urgent, done: !o.up && rem <= 0, el };
}
// UI.timer(ctx, lt, {secs, rate: 1 (x real time), t0, up, x, y, align, label, icon: 'clock', urgent: secs|true, fmt: 'auto'|'mm:ss'|'s'|'n'|'hh:mm:ss',
//   style: 'pill'|'lcd'|'big', end: 'TIME!', col, out, scale}) countdown pill; urgent -> red, shakes, bumps every second
UI.timer = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .2, .12); if (!v) return;
  const S = _ui_S * (o.scale || 1), st = _ui_timeState(lt, o), style = o.style || 'pill';
  const str = st.done && o.end ? o.end : (o.prefix || '') + _ui_tfmt(st.shown, o.fmt) + (o.suffix || '');
  const tb = st.tickAge < 1 ? jiggle(st.tickAge, 0, 4, .4) : 0;
  const shake = st.urgent ? Math.sin(lt * 52) * 4 * S + tb * 7 * S : 0;
  const sc = 1 + (st.urgent ? .14 : .05) * Math.max(0, tb);
  if (style === 'big') {
    const x = o.x ?? CX, y = o.y ?? H * _ui_pick(.32, .3), fs = o.size ?? 300 * S, red = st.urgent || st.done;
    _ui_push(ctx, x + shake, y, v.s * (1 + .25 * Math.max(0, tb)), v.a);
    _ui_ring(ctx, x, y, fs * .8, st.tickAge / .35, red ? '#FF4A5E' : '#FFD23F', 10 * S);
    _ui_text(ctx, str, x, y, fs, { fill: _ui_grad(ctx, y - fs * .4, y + fs * .4, red ? '#FF8A98' : '#FFF07A', red ? '#E8173F' : '#FFB300'), sw: fs * .1, font: LUCKY, shadow: true });
    ctx.restore(); return;
  }
  const h = (style === 'lcd' ? 96 : 64) * S, fs = h * (style === 'lcd' ? .5 : .54), lfs = h * (style === 'lcd' ? .2 : .3);
  const label = o.label ? String(o.label) : '', iw = o.icon === false ? 0 : h * .9;
  const vw = Math.max(_ui_rollW(ctx, str, fs, style === 'lcd' ? FONT : TITLE), style === 'lcd' && label ? _ui_tw(ctx, label, lfs, UIF, 700) : 0);
  const lw_ = label && style !== 'lcd' ? _ui_tw(ctx, label, lfs, UIF, 700) + h * .14 : 0, pw = iw + lw_ + vw + h * (iw ? .45 : .8);
  const x = o.x ?? W - 26 * S, y = o.y ?? H * _ui_pick(.05, .065), align = o.align || 'right';
  const px = align === 'left' ? x : align === 'center' ? x - pw / 2 : x - pw;
  _ui_push(ctx, px + pw / 2 + shake, y, v.s * sc, v.a);
  const col = st.urgent || (st.done && o.end) ? '#E8283F' : o.col || (style === 'lcd' ? '#18224F' : 'rgba(22,26,52,.9)');
  _ui_box(ctx, px, y - h / 2, pw, h, col, { r: style === 'lcd' ? h * .24 : h / 2, lw: 4 * S, rim: true, dy: 5 * S });
  if (iw) _ui_icon(ctx, o.icon || 'clock', px + h * .5, y, h * .32, { t: st.el });
  const tx = px + (iw ? h * .92 : h * .4);
  if (style === 'lcd') {
    if (label) _ui_text(ctx, label.toUpperCase(), tx, y - h * .25, lfs, { fill: '#9FB4FF', align: 'left', weight: 700 });
    ctx.save(); ctx.shadowColor = '#3ED6FF'; ctx.shadowBlur = 12 * S;
    _ui_text(ctx, str, tx, y + h * .1, fs, { fill: st.urgent ? '#fff' : (o.vcol || '#6FF0FF'), align: 'left', font: FONT, weight: 800 });
    ctx.restore();
  } else {
    if (label) _ui_text(ctx, label, tx, y, lfs, { fill: 'rgba(255,255,255,.85)', align: 'left', weight: 700 });
    _ui_text(ctx, str, tx + lw_, y, fs, { fill: o.vcol || (st.urgent ? '#fff' : '#fff'), align: 'left', font: TITLE, sw: fs * .12 });
  }
  ctx.restore();
};
// UI.hatchTimer(ctx, lt, {x, y, label: 'HATCHING IN', secs, rate, t0, text, progress, total, icon: 'egg', col, out, scale})
//   floating two-line timer pill above an object (x, y = point it hovers over, e.g. toScreen of the egg top); bobs gently
UI.hatchTimer = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .22, .12); if (!v) return;
  const S = _ui_S * (o.scale || 1), st = _ui_timeState(lt, Object.assign({ fmt: 'hh:mm:ss' }, o));
  const val = o.text ?? _ui_tfmt(st.shown, o.fmt || 'hh:mm:ss'), lab = o.label ?? 'HATCHING IN';
  const h = 92 * S, vfs = h * .4, lfs = h * .2, iw = h * .8;
  const pw = iw + Math.max(_ui_tw(ctx, val, vfs, TITLE, 400), _ui_tw(ctx, lab, lfs, UIF, 700)) + h * .5;
  const x = o.x ?? CX, y0 = (o.y ?? H * .3) - h * .75 + Math.sin(lt * 2.4) * 5 * S, px = x - pw / 2, col = o.col || '#5B3FD1';
  _ui_push(ctx, x, y0 + h * .6, v.s, v.a);
  pathPts(ctx, [[x - 14 * S, y0 + h / 2 - 3 * S], [x + 14 * S, y0 + h / 2 - 3 * S], [x, y0 + h / 2 + 16 * S]]); ctx.fillStyle = darken(col, .15); ctx.fill(); ctx.lineWidth = 4 * S; ctx.strokeStyle = INK; ctx.stroke();
  _ui_box(ctx, px, y0 - h / 2, pw, h, col, { r: h * .3, lw: 4.5 * S, rim: 'rgba(200,180,255,.45)', gloss: .2 });
  _ui_icon(ctx, o.icon || 'egg', px + h * .46, y0, h * .3);
  _ui_text(ctx, lab, px + iw, y0 - h * .2, lfs, { fill: '#D9CCFF', align: 'left', weight: 700 });
  _ui_text(ctx, val, px + iw, y0 + h * .1, vfs, { fill: '#fff', align: 'left', font: TITLE, sw: vfs * .12 });
  const pg = o.progress != null ? _ui_val(o.progress, lt) : o.total ? 1 - st.rem / o.total : null;
  if (pg != null) { const bw = pw - h * .5, by = y0 + h * .34; rrect(ctx, px + h * .25, by, bw, h * .1, h * .05); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill(); rrect(ctx, px + h * .25, by, bw * clamp(pg), h * .1, h * .05); ctx.fillStyle = '#6FF0FF'; ctx.fill(); }
  ctx.restore();
};
// ---------- vertical progress meter (long-form L1 size / L2 time meters) ----------
// UI.meter(ctx, lt, {value: 0..1 | fn(lt) | [[t, v], ...] (eases over o.ease s), log: [min, max], marks: [{v, label, icon, col}],
//   side: 'right'|'left', dir: 'up'|'down', label, badge: '×2', badgeCol, badgeAt: [t...], token: castId, tokenLabel: str | fn(v, lt),
//   fill: [c0, c1], x, y0, y1, ease: 0.5, out}) right-edge track with landmarks, travelling head token and a pop badge per step
UI.meter = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .3, .15); if (!v) return;
  const S = _ui_S * (o.scale || 1), side = o.side || 'right', sx = side === 'left' ? -1 : 1, dir = o.dir || 'up';
  const tw = 32 * S, edge = tw / 2 + 2 * 19 * S + 24 * S, xc = o.x ?? (side === 'left' ? edge : W - edge);
  const y0 = o.y0 ?? H * _ui_pick(.1, .11), y1 = o.y1 ?? H * _ui_pick(.53, .9);
  const map = q => o.log ? clamp(Math.log(Math.max(q, 1e-300) / o.log[0]) / Math.log(o.log[1] / o.log[0])) : clamp(q);
  const unmap = k => o.log ? o.log[0] * Math.pow(o.log[1] / o.log[0], k) : k;
  const kAt = t => {
    if (!Array.isArray(o.value)) return map(_ui_val(o.value, t));
    const st = o.value, d = o.ease ?? .5; let k = map(st[0][1]);
    for (let i = 1; i < st.length; i++) if (t >= st[i][0]) k = lerp(map(st[i - 1][1]), map(st[i][1]), ease(clamp((t - st[i][0]) / d)));
    return k;
  };
  const k = kAt(lt), raw = unmap(k), mv = Math.sign(k - kAt(lt - .4)) || 1;
  const yp = q => dir === 'up' ? lerp(y1, y0, q) : lerp(y0, y1, q), ty = yp(k);
  ctx.save(); ctx.globalAlpha *= v.a; ctx.translate((1 - easeOut(v.k)) * 140 * S * sx, 0);
  // track
  rrect(ctx, xc - tw / 2, y0 - tw * .5, tw, y1 - y0 + tw, tw / 2);
  ctx.fillStyle = '#1C2346'; ctx.fill(); ctx.lineWidth = 9 * S; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3.5 * S; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.save(); rrect(ctx, xc - tw / 2 + 3 * S, y0 - tw * .5 + 3 * S, tw - 6 * S, y1 - y0 + tw - 6 * S, tw / 2); ctx.clip();
  const ys = dir === 'up' ? y1 + tw : y0 - tw, fc = o.fill || (dir === 'up' ? ['#FFE8A3', '#FFB627'] : ['#FF9A3C', '#FF5FA8']);
  ctx.fillStyle = _ui_grad(ctx, Math.min(ys, ty), Math.max(ys, ty), fc[0], fc[1]); ctx.fillRect(xc - tw, Math.min(ys, ty), tw * 2, Math.abs(ty - ys));
  for (let i = 1; i < 48; i++) { const yy = lerp(y0, y1, i / 48); seg(ctx, xc - tw * .2, yy, xc + tw * .2, yy, 2 * S, 'rgba(255,255,255,.28)'); }
  ctx.restore();
  // landmarks: label on the inside, icon on the outside; the next one ahead glows cyan
  const marks = (o.marks || []).map(m => Object.assign({ k: map(m.v) }, m));
  const ahead = marks.filter(m => (m.k - k) * mv > .002).sort((a, b) => Math.abs(a.k - k) - Math.abs(b.k - k))[0];
  for (const m of marks) {
    const my = yp(m.k), ir = 19 * S, ix = xc + sx * (tw / 2 + ir + 9 * S);
    seg(ctx, xc - tw * .5, my, xc + tw * .5, my, 3 * S, '#fff');
    if (m.label) _ui_text(ctx, m.label, xc - sx * (tw / 2 + 12 * S), my, 22 * S, { align: side === 'right' ? 'right' : 'left', fill: '#fff', sw: 6 * S, weight: 700 });
    if (m === ahead) { circle(ctx, ix, my, ir * (1.45 + .1 * Math.sin(lt * 7))); ctx.fillStyle = 'rgba(62,214,255,.35)'; ctx.fill(); circle(ctx, ix, my, ir * 1.25); ctx.lineWidth = 4 * S; ctx.strokeStyle = '#3ED6FF'; ctx.stroke(); }
    circle(ctx, ix, my, ir); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3.5 * S; ctx.strokeStyle = INK; ctx.stroke();
    if (m.icon) _ui_icon(ctx, m.icon, ix, my, ir * .68); else { circle(ctx, ix, my, ir * .55); ctx.fillStyle = m.col || '#8B4DFF'; ctx.fill(); }
  }
  if (o.label) _ui_text(ctx, o.label, xc, y0 - tw * 1.5, 22 * S, { fill: '#fff', sw: 6 * S, font: TITLE });
  // token + value pill
  const tr = 31 * S;
  circle(ctx, xc, ty, tr * 1.18); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 4 * S; ctx.strokeStyle = INK; ctx.stroke();
  if (o.token) _ui_avatar(ctx, xc, ty, tr, o.token, { face: o.tokenFace || 'happy', bg: '#FFE7A6', t: lt });
  else { _ui_icon(ctx, 'star', xc, ty, tr * .8); }
  const tl = typeof o.tokenLabel === 'function' ? o.tokenLabel(raw, lt) : o.tokenLabel;
  if (tl) {
    const fs = 27 * S, pw = _ui_tw(ctx, tl, fs, TITLE, 400) + fs * 1.1, ph = fs * 1.55, ex = xc - sx * (tr * 1.25 + 10 * S), px = sx > 0 ? ex - pw : ex;
    pathPts(ctx, [[ex - sx * 2 * S, ty - ph * .26], [ex + sx * 12 * S, ty], [ex - sx * 2 * S, ty + ph * .26]]); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3.5 * S; ctx.strokeStyle = INK; ctx.stroke();
    _ui_box(ctx, px, ty - ph / 2, pw, ph, '#FFFFFF', { r: ph * .4, lw: 3.5 * S, dy: 4 * S });
    _ui_text(ctx, tl, px + pw / 2, ty, fs, { fill: INK, font: TITLE });
  }
  // step badge: pops on every step
  const times = o.badgeAt || (Array.isArray(o.value) ? o.value.slice(1).map(s => s[0]) : []);
  if (o.badge && times.length) {
    const last = times.filter(t => t <= lt).pop();
    if (last != null && lt - last < 1.1) {
      const a = lt - last, bk = backOut(clamp(a / .22), 2.6), al = 1 - clamp((a - .8) / .3), fs = 30 * S;
      const bw = _ui_tw(ctx, o.badge, fs, TITLE, 400) + fs * 1.1, bx = xc - sx * (bw * .35), by = y0 - tw * .5 - fs * 1.35;
      _ui_push(ctx, bx, by, bk, al, -.06 * sx);
      _ui_box(ctx, bx - bw / 2, by - fs * .75, bw, fs * 1.5, o.badgeCol || (o.badge.includes('÷') ? '#FF7AC0' : '#FFD23F'), { r: fs * .75, lw: 4 * S, gloss: .35 });
      _ui_text(ctx, o.badge, bx, by, fs, { fill: o.badge.includes('÷') ? '#fff' : INK, font: TITLE, sw: o.badge.includes('÷') ? fs * .14 : 0 });
      ctx.restore();
    }
  }
  ctx.restore();
};

// ---------- rules + quests ----------
function _ui_numCoin(ctx, x, y, r, n) {
  circle(ctx, x, y, r); ctx.fillStyle = _ui_grad(ctx, y - r, y + r, '#FFE877', '#F2A100'); ctx.fill(); ctx.lineWidth = Math.max(2 * U, r * .12); ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, x, y, r * .78); ctx.lineWidth = r * .09; ctx.strokeStyle = '#C97F00'; ctx.stroke();
  _ui_text(ctx, String(n), x, y + r * .04, r * 1.1, { fill: '#fff', sw: r * .2, stroke: '#9A5B00', font: LUCKY });
}
// UI.rules(ctx, lt, {rules: ['TABLET = CONTROL', 'PRESS LEAVE = OUT'], active: i | fn(lt), t: [appear times], x, y, scale, out})
//   persistent top-left rules HUD: numbered gold coin + text per rule, staggered pops, the active rule glows gold and pulses
UI.rules = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .2, .12); if (!v) return;
  const S = _ui_S * (o.scale || 1), x = o.x ?? 20 * S, y0 = o.y ?? (o.hud === false ? 20 : _ui_pick(100, 92)) * S, h = 56 * S, fs = h * .42, gap = 10 * S;
  const act = typeof o.active === 'function' ? o.active(lt) : o.active ?? -1;
  (o.rules || []).forEach((r, i) => {
    const k = pop(lt, o.t ? o.t[i] ?? 0 : i * .12, .22); if (k <= 0) return;
    const y = y0 + i * (h + gap) + h / 2, isA = i === act, pw = h * 1.05 + _ui_tw(ctx, r, fs, TITLE, 400) + h * .45;
    _ui_push(ctx, x, y, k * v.s * (isA ? 1.05 + .025 * Math.sin(lt * 6) : 1), v.a * (isA || act < 0 ? 1 : .72));
    if (isA) { rrect(ctx, x - 5 * S, y - h / 2 - 5 * S, pw + 10 * S, h + 10 * S, h * .36); ctx.fillStyle = 'rgba(255,201,60,.35)'; ctx.fill(); }
    _ui_box(ctx, x, y - h / 2, pw, h, 'rgba(26,28,44,.92)', { r: h * .3, lw: 3.5 * S, rim: isA ? '#FFC93C' : true, dy: 4 * S });
    _ui_numCoin(ctx, x + h * .52, y, h * .34, i + 1);
    _ui_text(ctx, r, x + h * 1.0, y, fs, { fill: '#fff', align: 'left', font: TITLE });
    ctx.restore();
  });
};
// UI.ruleCard(ctx, lt, {n: 1, title: 'RULE #1', text: 'THE TABLET HOLDER CONTROLS YOU', x, y, w, out}) big rule card with a gold number coin (L4 2:09)
UI.ruleCard = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .25, .14); if (!v) return;
  const S = _ui_S * (o.scale || 1), w = o.w ?? W * _ui_pick(.88, .44), cx = o.x ?? CX, cy = o.y ?? H * _ui_pick(.27, .22);
  const cr = 70 * S, fs = 38 * S, tx = cx - w / 2 + cr * 2.5, lines = _ui_wrap(ctx, String(o.text || '').toUpperCase(), w - cr * 2.5 - 40 * S, fs, TITLE, 400);
  const h = Math.max(cr * 2.5, 60 * S + lines.length * fs * 1.15 + 40 * S);
  _ui_push(ctx, cx, cy, v.s, v.a);
  _ui_box(ctx, cx - w / 2, cy - h / 2, w, h, '#2B2F3D', { r: 30 * S, lw: 6 * S, rim: '#E9B949', hi: .14 });
  _ui_numCoin(ctx, cx - w / 2 + cr * 1.25, cy, cr, o.n ?? 1);
  _ui_text(ctx, o.title || `RULE #${o.n ?? 1}`, tx, cy - h / 2 + 46 * S, 30 * S, { fill: '#FFC93C', align: 'left', font: TITLE });
  lines.forEach((l, i) => _ui_text(ctx, l, tx, cy - h / 2 + 92 * S + i * fs * 1.15, fs, { fill: '#fff', align: 'left', font: TITLE }));
  ctx.restore();
};
// UI.questTracker(ctx, lt, {title: 'QUEST', text: 'Apples', have: n | fn | [[t, n]...], need: 10, icon: 'apple', x, y, w, out})
//   top-left tracker "QUEST · Apples 3/10" with a bar; bumps on each new item; green check + COMPLETE at need
UI.questTracker = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .2, .12); if (!v) return;
  const S = _ui_S * (o.scale || 1), w = o.w ?? W * _ui_pick(.5, .24), x = o.x ?? 20 * S, y = o.y ?? _ui_pick(100, 92) * S, h = 120 * S;
  const f = t => Math.floor(_ui_val(o.have ?? 0, t) + 1e-6), have = f(lt), need = o.need ?? 10, ch = _ui_change(f, String, lt), done = have >= need;
  const bump = ch.age < 1 ? 1 + .1 * jiggle(ch.age, 0, 4, .35) : 1;
  _ui_push(ctx, x, y, v.s, v.a);
  _ui_glass(ctx, x, y, w, h, { r: 20 * S });
  _ui_icon(ctx, '!', x + 30 * S, y + 30 * S, 17 * S, { col: '#FFC93C' });
  _ui_text(ctx, o.title || 'QUEST', x + 56 * S, y + 30 * S, 24 * S, { fill: '#FFD93B', align: 'left', font: TITLE });
  _ui_icon(ctx, o.icon || 'apple', x + 38 * S, y + 74 * S, 22 * S);
  _ui_text(ctx, o.text || '', x + 72 * S, y + 74 * S, 30 * S, { fill: '#fff', align: 'left', weight: 700, maxW: w * .5 });
  ctx.save(); ctx.translate(x + w - 22 * S, y + 74 * S); ctx.scale(bump, bump);
  _ui_text(ctx, `${Math.min(have, need)}/${need}`, 0, 0, 34 * S, { fill: done ? '#5CFF7A' : '#fff', align: 'right', font: TITLE, sw: 5 * S });
  ctx.restore();
  const bw = w - 44 * S, bx = x + 22 * S, by = y + h - 22 * S;
  rrect(ctx, bx, by - 6 * S, bw, 12 * S, 6 * S); ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fill();
  const pk = clamp(_ui_val(o.have ?? 0, lt) / need);
  if (pk > 0) { rrect(ctx, bx, by - 6 * S, bw * pk, 12 * S, 6 * S); ctx.fillStyle = done ? '#FFC93C' : '#3BD16F'; ctx.fill(); }
  if (done) {
    const dk = pop(ch.age, 0, .22);
    _ui_icon(ctx, 'check', x + w - 8 * S, y + 8 * S, 24 * S * dk);
    if (o.complete !== false) { _ui_push(ctx, x + w / 2, y + h + 30 * S, dk, 1); _ui_box(ctx, x + w / 2 - 120 * S, y + h + 8 * S, 240 * S, 44 * S, '#26C966', { r: 22 * S, lw: 4 * S, gloss: .3 }); _ui_text(ctx, 'COMPLETE!', x + w / 2, y + h + 30 * S, 28 * S, { fill: '#fff', sw: 5 * S, font: TITLE }); ctx.restore(); }
  }
  ctx.restore();
};

// ---------- in-game chrome ----------
// UI.gameHud(ctx, lt, {icons: ['menu', 'chat'] (+ 'emote' ...), x, y, size, active: i, players: {...UI.players options}, out})
//   our own top-left client menu cluster that says "we are inside the game" (+ optional top-right players list)
UI.gameHud = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .15, .1);
  if (v) {
    const S = _ui_S * (o.scale || 1), sz = o.size ?? _ui_pick(42, 60) * S, gap = 8 * S, x = o.x ?? 20 * S, y = o.y ?? 20 * S, icons = o.icons || ['menu', 'chat'];
    const cw = icons.length * sz + (icons.length - 1) * gap + 12 * S;
    ctx.save(); ctx.globalAlpha *= v.a;
    _ui_glass(ctx, x, y, cw, sz + 12 * S, { r: (sz + 12 * S) * .3, col: 'rgba(20,24,46,.7)' });
    icons.forEach((ic, i) => {
      const px = x + 6 * S + i * (sz + gap), py = y + 6 * S, on = o.active === i;
      rrect(ctx, px, py, sz, sz, sz * .26); ctx.fillStyle = on ? 'rgba(255,255,255,.32)' : 'rgba(255,255,255,.1)'; ctx.fill();
      _ui_icon(ctx, ic, px + sz / 2, py + sz / 2, sz * (ic === 'menu' ? .3 : .34), { col: '#fff', bg: '#3A4068', lw: 3 * S });
    });
    ctx.restore();
  }
  if (o.players) UI.players(ctx, lt, Object.assign({ out: o.out }, o.players));
};
// UI.players(ctx, lt, {list: ['name' | {name, val, col, you}], count: n | fn | [[t, n]...], title: 'Players', stat: 'Wins', x, y, w, rows: 8, size, out})
//   top-right players / leaderboard list; when count drops, rows fade out and the panel shrinks (S6 24 -> 1)
UI.players = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .2, .12); if (!v) return;
  const S = _ui_S * (o.scale || 1), w = o.w ?? (o.stat ? 330 : 262) * S, fs = o.size ?? 24 * S, lh = fs * 1.42, rows = o.rows ?? 8, pad = 14 * S;
  const x = o.x ?? W - 20 * S - w, y = o.y ?? 20 * S;
  const list = (o.list || []).map(p => typeof p === 'string' ? { name: p } : p);
  const cf = t => o.count != null ? Math.max(0, Math.round(_ui_val(o.count, t))) : list.length;
  const cnt = cf(lt), ch = _ui_change(cf, String, lt), prev = cf(lt - ch.age - 1 / FPS), fk = easeOut(clamp(ch.age / .22));
  const nShow = Math.min(rows, list.length, cnt), nPrev = Math.min(rows, list.length, prev), nDraw = Math.max(nShow, nPrev);
  const more = cnt > nShow && list.length > rows;
  const hh = lh * 1.25, rowsH = (nShow + (nPrev - nShow) * (1 - fk)) * lh + (more ? lh * .7 : 0), h = hh + rowsH + pad;
  _ui_push(ctx, x + w, y, v.s, v.a);
  _ui_glass(ctx, x, y, w, h, { r: 16 * S });
  _ui_text(ctx, o.title || 'Players', x + pad, y + hh / 2 + 2 * S, fs * 1.02, { fill: '#fff', align: 'left', weight: 700 });
  const cb = ch.age < 1 ? 1 + .18 * jiggle(ch.age, 0, 4, .35) : 1;
  ctx.save(); ctx.translate(x + w - pad, y + hh / 2 + 2 * S); ctx.scale(cb, cb);
  const cs = String(cnt), cw = _ui_tw(ctx, cs, fs, UIF, 700);
  _ui_text(ctx, cs, 0, 0, fs, { fill: ch.age < .4 && ch.delta < 0 ? '#FF6B7E' : '#fff', align: 'right', weight: 700 });
  _ui_icon(ctx, 'person', -cw - fs * .6, 0, fs * .5);
  if (o.stat) _ui_text(ctx, o.stat, -cw - fs * 1.4, 0, fs * .8, { fill: 'rgba(255,255,255,.6)', align: 'right', weight: 600 });
  ctx.restore();
  seg(ctx, x + pad, y + hh, x + w - pad, y + hh, 2 * S, 'rgba(255,255,255,.14)');
  ctx.save(); rrect(ctx, x, y, w, h, 16 * S); ctx.clip();
  for (let i = 0; i < nDraw; i++) {
    const p = list[i], py = y + hh + lh * (i + .5) + 2 * S, leaving = i >= nShow;
    ctx.save(); if (leaving) ctx.globalAlpha *= 1 - fk;
    if (p.you) { rrect(ctx, x + 6 * S, py - lh * .45, w - 12 * S, lh * .9, 8 * S); ctx.fillStyle = 'rgba(255,217,59,.18)'; ctx.fill(); }
    _ui_text(ctx, p.name, x + pad, py, fs * .9, { fill: p.col || (p.you ? '#FFD93B' : '#fff'), align: 'left', weight: 600, maxW: w * (o.stat ? .62 : .9) });
    if (p.val != null) _ui_text(ctx, typeof p.val === 'number' ? fmt(p.val) : String(p.val), x + w - pad, py, fs * .9, { fill: '#fff', align: 'right', weight: 700 });
    ctx.restore();
  }
  if (more) _ui_text(ctx, `+${cnt - nShow} more`, x + pad, y + hh + nShow * lh + lh * .38, fs * .78, { fill: 'rgba(255,255,255,.55)', align: 'left', weight: 600 });
  ctx.restore();
  ctx.restore();
};

// ---------- device frames ----------
const _ui_DEV = {
  phone: _ui_LONG ? { w: H * .58 / 2.02, a: 2.02, y: .35 } : { w: W * .46, a: 2.02, y: .3 },
  tablet: _ui_LONG ? { w: W * .46, a: .7, y: .33 } : { w: W * .86, a: .7, y: .28 },
  monitor: _ui_LONG ? { w: W * .42, a: .6, y: .31 } : { w: W * .88, a: .6, y: .26 },
};
function _ui_device(ctx, lt, o, kind) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .26, .14); if (!v) return null;
  const S = _ui_S, D = _ui_DEV[kind], w = o.w ?? (o.h ? o.h / D.a : D.w), h = o.h ?? w * D.a;
  const cx = o.x ?? CX, cy = o.y ?? H * D.y, x = cx - w / 2, y = cy - h / 2;
  _ui_push(ctx, cx, cy, v.s, v.a, o.tilt || 0);
  let sx, sy, sw, sh, sr;
  if (kind === 'phone') {
    const r = w * .15, b = w * .045;
    for (const [by, bh] of [[.2, .08], [.31, .08]]) { rrect(ctx, x - 7 * S, y + h * by, 14 * S, h * bh, 5 * S); ctx.fillStyle = darken(o.col || '#2D3142', .2); ctx.fill(); ctx.lineWidth = 3 * S; ctx.strokeStyle = INK; ctx.stroke(); }
    _ui_box(ctx, x, y, w, h, o.col || '#2D3142', { r, lw: 6 * S, gloss: .12 });
    sx = x + b; sy = y + b; sw = w - b * 2; sh = h - b * 2; sr = r - b;
  } else if (kind === 'tablet') {
    const r = h * .09, b = h * .055;
    _ui_box(ctx, x, y, w, h, o.col || '#3B55D9', { r, lw: 6 * S, gloss: .15 });
    rrect(ctx, x + b * .45, y + b * .45, w - b * .9, h - b * .9, r * .8); ctx.fillStyle = '#1D2030'; ctx.fill();
    sx = x + b; sy = y + b; sw = w - b * 2; sh = h - b * 2; sr = r * .45;
  } else {
    const b = w * .028, chin = h * .07;
    rrect(ctx, cx - w * .06, y + h - 4 * S, w * .12, h * .16, 6 * S); ctx.fillStyle = '#4A4F60'; ctx.fill(); ctx.lineWidth = 5 * S; ctx.strokeStyle = INK; ctx.stroke();
    _ui_box(ctx, cx - w * .2, y + h + h * .14, w * .4, h * .06, '#4A4F60', { r: h * .03, lw: 5 * S, drop: false });
    _ui_box(ctx, x, y, w, h, o.col || '#2A2D38', { r: 18 * S, lw: 6 * S, gloss: .1 });
    circle(ctx, cx, y + h - chin / 2, chin * .16); ctx.fillStyle = '#5DFF8A'; ctx.fill();
    sx = x + b; sy = y + b; sw = w - b * 2; sh = h - b * 2 - chin + b; sr = 8 * S;
  }
  ctx.save(); rrect(ctx, sx, sy, sw, sh, sr); ctx.clip();
  ctx.fillStyle = o.bg || _ui_grad(ctx, sy, sy + sh, '#F6F8FF', '#DDE6FA'); ctx.fillRect(sx, sy, sw, sh);
  if (o.screen) { _ui_nest++; try { ctx.save(); o.screen(ctx, sx, sy, sw, sh, lt); ctx.restore(); } finally { _ui_nest--; } }
  if (kind === 'phone' && o.status !== false) {
    const fs = sw * .045, dark = o.statusDark ?? false, c = dark ? '#fff' : INK;
    _ui_text(ctx, o.time || '8:47', sx + sw * .1, sy + sw * .07, fs, { fill: c, align: 'left', weight: 700 });
    rrect(ctx, sx + sw * .8, sy + sw * .052, sw * .085, sw * .038, 3 * S); ctx.lineWidth = 2 * S; ctx.strokeStyle = c; ctx.stroke();
    rrect(ctx, sx + sw * .808, sy + sw * .06, sw * .085 * clamp(o.battery ?? .8) - sw * .016, sw * .022, 2 * S); ctx.fillStyle = (o.battery ?? .8) < .15 ? '#FF3B5C' : c; ctx.fill();
    for (let i = 0; i < 3; i++) { rrect(ctx, sx + sw * (.7 + i * .025), sy + sw * (.08 - i * .012), sw * .016, sw * (.016 + i * .012), 1.5 * S); ctx.fillStyle = c; ctx.fill(); }
    rrect(ctx, cx - sw * .14, sy + sw * .035, sw * .28, sw * .07, sw * .035); ctx.fillStyle = '#121318'; ctx.fill();
    rrect(ctx, cx - sw * .17, sy + sh - sw * .045, sw * .34, sw * .014, sw * .007); ctx.fillStyle = rgba(c, .5); ctx.fill();
  }
  if (kind === 'tablet') { circle(ctx, sx + sw / 2, sy - (sy - y) * .5, 4 * S); ctx.fillStyle = '#555B70'; ctx.fill(); }
  // glass glare
  ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.moveTo(sx + sw * .55, sy); ctx.lineTo(sx + sw * .8, sy); ctx.lineTo(sx + sw * .3, sy + sh); ctx.lineTo(sx + sw * .05, sy + sh); ctx.closePath(); ctx.fill();
  ctx.restore();
  rrect(ctx, sx, sy, sw, sh, sr); ctx.lineWidth = 3 * S; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.stroke();
  ctx.restore();
  return { x: sx, y: sy, w: sw, h: sh };
}
// UI.phone(ctx, lt, {x, y, w, h, tilt, col, bg, time: '8:47', battery: 0..1, status, statusDark, screen: (ctx, x, y, w, h, lt) => {...}, out}) -> screen rect
//   the screen callback draws in the device's local space (it may call UI.* functions: they will not reset the transform)
UI.phone = (ctx, lt, o = {}) => _ui_device(ctx, lt, o, 'phone');
// UI.tablet(ctx, lt, {x, y, w, h, tilt, col, bg, screen, out}) landscape tablet frame (default blue case)
UI.tablet = (ctx, lt, o = {}) => _ui_device(ctx, lt, o, 'tablet');
// UI.monitor(ctx, lt, {x, y, w, h, tilt, col, bg, screen, out}) desktop monitor with stand
UI.monitor = (ctx, lt, o = {}) => _ui_device(ctx, lt, o, 'monitor');

// UI.videoPlayer(ctx, lt, {x, y, w, h, title, channel, avatar, progress: 0..1 | fn | {from, to, t0, t1}, len: '1:12', live, viewers: n | fn | {...},
//   ribbon: 'Mommy tries an OBBY!', ribbonCol, screen: fn, tilt, out}) our own player / livestream frame with LIVE badge + rolling viewer count
UI.videoPlayer = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .24, .14); if (!v) return;
  const S = _ui_S * (o.scale || 1), w = o.w ?? W * _ui_pick(.9, .5), h = o.h ?? w * 9 / 16;
  const cx = o.x ?? CX, cy = o.y ?? H * _ui_pick(.27, .33), x = cx - w / 2, y = cy - h / 2, fs = w * _ui_pick(.042, .034);
  _ui_push(ctx, cx, cy, v.s, v.a, o.tilt || 0);
  _ui_box(ctx, x - 10 * S, y - 10 * S, w + 20 * S, h + 20 * S, '#17181F', { r: 28 * S, lw: 6 * S });
  ctx.save(); rrect(ctx, x, y, w, h, 18 * S); ctx.clip();
  ctx.fillStyle = _ui_grad(ctx, y, y + h, '#4B4F8C', '#23264A'); ctx.fillRect(x, y, w, h);
  if (o.screen) { _ui_nest++; try { ctx.save(); o.screen(ctx, x, y, w, h, lt); ctx.restore(); } finally { _ui_nest--; } }
  else { circle(ctx, cx, cy, h * .14); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill(); _ui_poly(ctx, cx + h * .02, cy, h * .07, 3, 0); ctx.fillStyle = '#2A2D50'; ctx.fill(); }
  // top + bottom scrims
  ctx.fillStyle = _ui_grad(ctx, y, y + h * .22, 'rgba(10,10,20,.6)', 'rgba(10,10,20,0)'); ctx.fillRect(x, y, w, h * .22);
  ctx.fillStyle = _ui_grad(ctx, y + h * .74, y + h, 'rgba(10,10,20,0)', 'rgba(10,10,20,.7)'); ctx.fillRect(x, y + h * .74, w, h * .26);
  let tx = x + fs * .9;
  if (o.live) {
    const lw = _ui_tw(ctx, 'LIVE', fs, TITLE, 400) + fs * 1.9, ly = y + fs * 1.25;
    _ui_box(ctx, tx, ly - fs * .72, lw, fs * 1.44, '#FF2D45', { r: fs * .3, lw: 3 * S, drop: false });
    circle(ctx, tx + fs * .65, ly, fs * .22 * (.8 + .35 * Math.max(0, Math.sin(lt * 6)))); ctx.fillStyle = '#fff'; ctx.fill();
    _ui_text(ctx, 'LIVE', tx + fs * 1.1, ly, fs, { fill: '#fff', align: 'left', font: TITLE });
    tx += lw + fs * .5;
    if (o.viewers != null) {
      const vf = t => _ui_val(o.viewers, t), vv = vf(lt), vs = fmt(Math.floor(vv)), rate = (vv - vf(lt - 1 / FPS)) * FPS;
      const vw = _ui_rollW(ctx, vs, fs, TITLE) + _ui_tw(ctx, ' watching', fs * .8, UIF, 600) + fs * 2.4;
      _ui_glass(ctx, tx, ly - fs * .72, vw, fs * 1.44, { r: fs * .72 });
      _ui_icon(ctx, 'eye', tx + fs * .8, ly, fs * .5);
      const nw = _ui_roll(ctx, vs, vv, rate, tx + fs * 1.5, ly, fs, { align: 'left', sw: 0 });
      _ui_text(ctx, 'watching', tx + fs * 1.5 + nw + fs * .3, ly, fs * .8, { fill: 'rgba(255,255,255,.75)', align: 'left', weight: 600 });
    }
  } else if (o.title) {
    if (o.avatar !== false) _ui_avatar(ctx, tx + fs * .6, y + fs * 1.3, fs * .75, o.avatar || null, { col: '#FF7AC0', bg: '#FFE3F0' });
    _ui_text(ctx, o.title, tx + fs * 1.7, y + fs * 1.1, fs * 1.05, { fill: '#fff', align: 'left', weight: 700, maxW: w - fs * 4 });
    if (o.channel) _ui_text(ctx, o.channel, tx + fs * 1.7, y + fs * 2.1, fs * .75, { fill: 'rgba(255,255,255,.75)', align: 'left', weight: 600 });
  }
  if (!o.live) {
    const p = clamp(_ui_val(o.progress ?? 0, lt)), by = y + h - fs * 2.2, bx = x + fs * .9, bw = w - fs * 1.8;
    rrect(ctx, bx, by - 3 * S, bw, 6 * S, 3 * S); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
    rrect(ctx, bx, by - 3 * S, bw * p, 6 * S, 3 * S); ctx.fillStyle = '#FF3B5C'; ctx.fill();
    circle(ctx, bx + bw * p, by, 9 * S); ctx.fillStyle = '#FF3B5C'; ctx.fill();
    const cy2 = y + h - fs * 1.05;
    _ui_poly(ctx, bx + fs * .55, cy2, fs * .5, 3, 0); ctx.fillStyle = '#fff'; ctx.fill();
    const len = o.len || '1:12', secs = (+len.split(':')[0] * 60 + +len.split(':')[1]) * p;
    _ui_text(ctx, `${_ui_tfmt(secs, 'm:ss')} / ${len}`, bx + fs * 1.5, cy2, fs * .8, { fill: '#fff', align: 'left', weight: 600 });
    ctx.lineWidth = 3.5 * S; ctx.strokeStyle = '#fff'; const fx = x + w - fs * 1.6, q = fs * .32;
    ctx.beginPath(); ctx.moveTo(fx - q, cy2 - q * .3); ctx.lineTo(fx - q, cy2 - q); ctx.lineTo(fx - q * .3, cy2 - q); ctx.moveTo(fx + q * .3, cy2 + q); ctx.lineTo(fx + q, cy2 + q); ctx.lineTo(fx + q, cy2 + q * .3); ctx.stroke();
    circle(ctx, fx - fs * 1.3, cy2, q * .75); ctx.stroke();
  }
  ctx.restore();
  rrect(ctx, x, y, w, h, 18 * S); ctx.lineWidth = 3 * S; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.stroke();
  if (o.ribbon) {
    const rf = fs * 1.05, rw = _ui_tw(ctx, o.ribbon, rf, TITLE, 400) + rf * 1.6, rx = x + 24 * S, ry = y - 10 * S;
    _ui_push(ctx, rx + rw / 2, ry, pop(lt, .12, .22), 1, -.03);
    _ui_box(ctx, rx, ry - rf * .8, rw, rf * 1.6, o.ribbonCol || '#FF5FA8', { r: rf * .35, lw: 4.5 * S, gloss: .3 });
    _ui_text(ctx, o.ribbon, rx + rw / 2, ry, rf, { fill: '#fff', sw: rf * .16, font: TITLE });
    ctx.restore();
  }
  ctx.restore();
};
// UI.facecam(ctx, lt, {x, y, w, h (top-left corner), id, face, pose, col: '#FF7AC0', bg, name, rec: 'LIVE'|'REC'|false, screen: fn, out})
//   streamer facecam: coloured rounded frame + white border, cast bust inside, name pill on the top edge
UI.facecam = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .24, .14); if (!v) return;
  const S = _ui_S * (o.scale || 1), w = o.w ?? W * _ui_pick(.36, .19), h = o.h ?? w * _ui_pick(1, .78);
  const x = o.x ?? 28 * S, y = o.y ?? H - h - _ui_pick(80, 28) * S, col = o.col || '#FF7AC0';
  _ui_push(ctx, x, y + h, v.s, v.a);
  _ui_box(ctx, x - 12 * S, y - 12 * S, w + 24 * S, h + 24 * S, col, { r: 34 * S, lw: 6 * S, gloss: .25 });
  rrect(ctx, x - 2 * S, y - 2 * S, w + 4 * S, h + 4 * S, 24 * S); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.save(); rrect(ctx, x + 4 * S, y + 4 * S, w - 8 * S, h - 8 * S, 20 * S); ctx.clip();
  ctx.fillStyle = o.bg || _ui_grad(ctx, y, y + h, '#FFE6F2', '#F3C9E4'); ctx.fillRect(x, y, w, h);
  if (o.screen) { _ui_nest++; try { ctx.save(); o.screen(ctx, x, y, w, h, lt); ctx.restore(); } finally { _ui_nest--; } }
  else if (o.id && typeof CP !== 'undefined') {
    const s = h * .5 / Math.max(.5, CP.scaleOf ? CP.scaleOf(o.id) : 1);
    CP.draw(ctx, { id: o.id, x: x + w / 2, y: y + h * .5 + CP.headOffset(o.id, s), s, pose: o.pose || 'idle', face: o.face || 'happy', t: lt });
  }
  ctx.restore();
  rrect(ctx, x + 4 * S, y + 4 * S, w - 8 * S, h - 8 * S, 20 * S); ctx.lineWidth = 3 * S; ctx.strokeStyle = INK; ctx.stroke();
  if (o.rec !== false) {
    const rs = 22 * S, lab = o.rec || 'LIVE';
    _ui_box(ctx, x + 14 * S, y + 14 * S, _ui_tw(ctx, lab, rs, TITLE, 400) + rs * 1.9, rs * 1.5, '#FF2D45', { r: rs * .4, lw: 3 * S, drop: false });
    circle(ctx, x + 14 * S + rs * .7, y + 14 * S + rs * .75, rs * .22 * (.8 + .4 * Math.max(0, Math.sin(lt * 6)))); ctx.fillStyle = '#fff'; ctx.fill();
    _ui_text(ctx, lab, x + 14 * S + rs * 1.15, y + 14 * S + rs * .75, rs, { fill: '#fff', align: 'left', font: TITLE });
  }
  if (o.name) { const nf = 26 * S, nw = _ui_tw(ctx, o.name, nf, UIF, 700) + nf * 1.4; _ui_box(ctx, x + w / 2 - nw / 2, y - 12 * S - nf * .8, nw, nf * 1.6, '#FFFFFF', { r: nf * .8, lw: 4 * S }); _ui_text(ctx, o.name, x + w / 2, y - 12 * S, nf, { fill: INK, weight: 700 }); }
  ctx.restore();
};
// ---------- subscribe gag ----------
// UI.subscribeGag(ctx, lt, {x, y, w, h, label: 'SUBSCRIBE', done: 'SUBSCRIBED', press: 0.6, cursor: 'hand'|'arrow'|'pencil'|'block', cursorCol, plus, out})
//   big red button pops in (0.22 s), a cartoon cursor flies in and presses at o.press: squash 2-3 frames, flips to grey SUBSCRIBED
//   with a bell, gold bell badge rings ~0.5 s, burst + sparkles; cursor leaves 0.35 s after
UI.subscribeGag = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .22, .14); if (!v) return;
  const S = _ui_S * (o.scale || 1), w = o.w ?? W * _ui_pick(.72, .34), h = o.h ?? w * .22;
  const cx = o.x ?? CX, cy = o.y ?? H * _ui_pick(.42, .42), tp = o.press ?? .6, done = lt >= tp + .07;
  const pk = lt >= tp - .03 && lt < tp + .12 ? Math.sin(Math.PI * inv(tp - .03, tp + .12, lt)) : 0, jg = done ? jiggle(lt, tp + .07, 5, .35) : 0;
  _ui_burst(ctx, cx, cy, w * .42, w * .66, (lt - tp) / .35, 14, '#fff', 7 * S);
  _ui_push(ctx, cx, cy + pk * 8 * S, v.s * (1 + .06 * pk - .03 * jg), v.a, 0, v.s * (1 - .14 * pk + .05 * jg));
  if (!done) _ui_button(ctx, cx, cy, w, h, '#FF2D45', o.label || 'SUBSCRIBE', { size: h * .52, press: pk });
  else {
    _ui_button(ctx, cx, cy, w, h, '#ECEEF3', o.done || 'SUBSCRIBED', { fg: '#3A3F4E', size: h * .46, icon: 'bell', iconO: { col: '#6A7084' } });
    const bk = pop(lt, tp + .1, .25), br = h * .27 * bk;
    if (br > .5) {
      ctx.save(); ctx.translate(cx + w / 2 - h * .14, cy - h * .44); ctx.rotate(.55 * jiggle(lt, tp + .15, 6, .18));
      circle(ctx, 0, 0, br * 1.25); ctx.fillStyle = '#FFC93C'; ctx.fill(); ctx.lineWidth = 4 * S; ctx.strokeStyle = INK; ctx.stroke();
      _ui_icon(ctx, 'bell', 0, br * .05, br * .85, { col: '#fff' }); ctx.restore();
    }
  }
  ctx.restore();
  if (done && lt < tp + 1.4) _ui_sparkles(ctx, cx, cy, w * .6, h * 1.3, lt, 9, 2, '#FFFFFF', 20 * S);
  if (o.plus && done) { const a = lt - tp; if (a < .8) _ui_text(ctx, o.plus, cx + w * .32, cy - h * .7 - a * 90 * S, h * .4, { fill: '#5CFF7A', sw: h * .1, font: TITLE }); }
  if (o.cursor !== false) _ui_presser(ctx, lt, cx + w * .2, cy + h * .12, tp, { kind: o.cursor || 'hand', size: h * (o.cursor === 'pencil' ? 2.6 : 1.5), col: o.cursorCol });
};

// ---------- comment sheet ----------
// UI.commentSheet(ctx, lt, {comments: [{user, text, likes, pinned, t, id, col}], count: n | fn | {from, to, t0, t1}, title: 'Comments',
//   typing: {user: '@You', text: 'PANCAKE', t0: .6, cps: 9, post}, theme: 'light'|'dark', x, y, w, h, size, tap: true, out})
//   slides up from the bottom (0.22 s); the keyword types into the box, send is tapped, the post pushes in under the pinned row
UI.commentSheet = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  if (lt < 0) return;
  const q = o.out != null ? clamp((lt - o.out) / .18) : 0; if (q >= 1) return;
  const S = _ui_S * (o.scale || 1), w = o.w ?? W * _ui_pick(.9, .36), h = o.h ?? H * _ui_pick(.37, .62);
  const x = o.x ?? (_ui_LONG ? W - w - 40 * S : (W - w) / 2), y = o.y ?? H * _ui_pick(.025, .05);
  const dy = (1 - backOut(clamp(lt / .22), 1.2)) * (H - y + 30 * S) + easeIn(q) * (H - y);
  const dark = o.theme === 'dark', bg = dark ? '#1E2133' : '#FFFFFF', fg = dark ? '#FFFFFF' : INK, sub = dark ? '#A0A6BB' : '#8B8595';
  ctx.save(); ctx.translate(0, dy); ctx.globalAlpha *= clamp(lt / .06);
  _ui_box(ctx, x, y, w, h, bg, { r: 30 * S, lw: 5 * S, hi: .02, lo: .04 });
  const fs = o.size ?? _ui_pick(30, 32) * S, rowH = fs * 2.5, hdr = fs * 2.1, inH = fs * 2.3, pad = fs * .75;
  // header
  _ui_text(ctx, o.title || 'Comments', x + pad, y + hdr / 2, fs * 1.08, { fill: fg, align: 'left', weight: 700 });
  if (o.count != null) { const cw = _ui_tw(ctx, (o.title || 'Comments') + ' ', fs * 1.08, UIF, 700); _ui_text(ctx, _ui_kfmt(_ui_val(o.count, lt)), x + pad + cw, y + hdr / 2, fs * .9, { fill: sub, align: 'left', weight: 600 }); }
  const xx = x + w - pad - fs * .3; seg(ctx, xx - fs * .32, y + hdr / 2 - fs * .32, xx + fs * .32, y + hdr / 2 + fs * .32, 4 * S, fg); seg(ctx, xx + fs * .32, y + hdr / 2 - fs * .32, xx - fs * .32, y + hdr / 2 + fs * .32, 4 * S, fg);
  seg(ctx, x + 4 * S, y + hdr, x + w - 4 * S, y + hdr, 2 * S, dark ? 'rgba(255,255,255,.12)' : '#ECE8EE');
  // rows
  const ty = o.typing, cps = ty ? ty.cps ?? 9 : 9, t0 = ty ? ty.t0 ?? .6 : 0, tDone = ty ? t0 + ty.text.length / cps : 0, post = ty ? ty.post ?? tDone + .35 : 1e9;
  const vis = (o.comments || []).filter(c => (c.t ?? 0) <= lt), pinned = vis.filter(c => c.pinned), others = vis.filter(c => !c.pinned);
  const mine = ty && lt >= post ? [{ user: ty.user || '@You', text: ty.text, likes: ty.likes ?? 1, t: post, mine: true, id: ty.id, col: ty.col, when: 'now' }] : [];
  const maxRows = Math.max(1, Math.floor((h - hdr - inH - pad) / rowH)), keep = Math.max(0, maxRows - pinned.length - mine.length);
  const list = [...pinned, ...mine, ...others.slice(Math.max(0, others.length - keep))].slice(0, maxRows);
  ctx.save(); rrect(ctx, x + 3 * S, y + hdr, w - 6 * S, h - hdr - inH - pad * .4, 4 * S); ctx.clip();
  list.forEach((c, i) => {
    const age = lt - (c.t ?? -9), k = easeOut(clamp(age / .25)), ry = y + hdr + pad * .25 + i * rowH + (1 - k) * rowH * .6;
    ctx.save(); ctx.globalAlpha *= clamp(age / .15);
    if (c.pinned) { rrect(ctx, x + 10 * S, ry + 4 * S, w - 20 * S, rowH - 8 * S, 16 * S); ctx.fillStyle = dark ? '#3A3520' : '#FFF3C4'; ctx.fill(); }
    if (c.mine) { rrect(ctx, x + 10 * S, ry + 4 * S, w - 20 * S, rowH - 8 * S, 16 * S); ctx.fillStyle = rgba('#7CC8FF', .45 * (1 - clamp((age - .4) / .8))); ctx.fill(); }
    _ui_avatar(ctx, x + pad + fs * .95, ry + rowH / 2, fs * .82, c.id || c.user, { col: c.col, bg: c.mine ? '#CDE8FF' : '#E8EDF7' });
    const tx = x + pad + fs * 2.1;
    let hx = tx;
    if (c.pinned) { _ui_icon(ctx, 'pin', hx + fs * .2, ry + rowH * .3, fs * .32); _ui_text(ctx, 'Pinned', hx + fs * .5, ry + rowH * .3, fs * .58, { fill: sub, align: 'left', weight: 600 }); hx += _ui_tw(ctx, 'Pinned', fs * .58, UIF, 600) + fs * .85; }
    _ui_text(ctx, `${c.user}  ·  ${c.when || ['2h', '5m', '1d', '3h', '9m'][i % 5]}`, hx, ry + rowH * .3, fs * .6, { fill: sub, align: 'left', weight: 600 });
    _ui_text(ctx, c.text, tx, ry + rowH * .66, fs, { fill: fg, align: 'left', weight: 700, maxW: w - fs * 5.2 });
    const lx = x + w - pad - fs * .45, lk = c.mine ? (age < .3 ? 1 + .4 * Math.sin(age / .3 * Math.PI) : 1) : 1;
    _ui_icon(ctx, 'heart', lx, ry + rowH * .4, fs * .4 * lk, { col: c.mine || c.liked ? '#FF2D55' : (dark ? '#8890A8' : '#C9C3CF') });
    _ui_text(ctx, _ui_kfmt(_ui_val(c.likes ?? 0, lt)), lx, ry + rowH * .76, fs * .5, { fill: sub, weight: 600 });
    if (c.mine && age < 1.1) for (let j = 0; j < 6; j++) { const a = age - j * .06; if (a <= 0 || a > .8) continue; const hx2 = lx + Math.sin(j * 2.3 + a * 6) * fs * .6, hy2 = ry + rowH * .4 - a * fs * 3.2; ctx.save(); ctx.globalAlpha *= 1 - a / .8; _ui_icon(ctx, 'heart', hx2, hy2, fs * (.22 + .1 * hash1(j))); ctx.restore(); }
    ctx.restore();
  });
  ctx.restore();
  // input row
  const iy = y + h - inH - pad * .3, fx = x + pad + fs * 1.9, fw = w - pad * 2 - fs * 3.9, typing = ty && lt >= t0 && lt < post;
  _ui_avatar(ctx, x + pad + fs * .8, iy + inH / 2, fs * .7, ty ? ty.id || ty.user || '@You' : '@You', { bg: '#CDE8FF' });
  rrect(ctx, fx, iy + inH * .14, fw, inH * .72, inH * .36); ctx.fillStyle = dark ? '#2C3048' : '#F1F2F6'; ctx.fill(); ctx.lineWidth = 2.5 * S; ctx.strokeStyle = typing ? '#3E8BFF' : (dark ? '#3A3F5A' : '#E2E2EA'); ctx.stroke();
  if (typing) _ui_type(ctx, lt, ty.text, fx + fs * .6, iy + inH / 2, { t0, cps, size: fs * .92, col: fg, weight: 700, cursorCol: '#3E8BFF' });
  else _ui_text(ctx, o.placeholder || 'Write a comment...', fx + fs * .6, iy + inH / 2, fs * .85, { fill: sub, align: 'left', weight: 500 });
  const sx = x + w - pad - fs * .95, sy = iy + inH / 2, sk = lt >= post - .06 && lt < post + .1 ? .8 : 1;
  _ui_icon(ctx, 'send', sx, sy, fs * .78 * sk, { col: typing && lt >= tDone ? '#3E8BFF' : '#B8BDCB' });
  if (ty && o.tap !== false) _ui_presser(ctx, lt, sx, sy, post - .06, { kind: 'hand', size: fs * 4, lead: .25 });
  ctx.restore();
};

// ---------- trade window ----------
function _ui_art(ctx, it, x, y, s, lt) {
  if (it.draw) return it.draw(ctx, x, y, s, lt);
  if (it.id) return _ui_avatar(ctx, x, y, s * .5, it.id, { square: true, face: it.face || 'happy', bg: 'rgba(255,255,255,.55)', zoom: 1.15, lw: 3 * _ui_S });
  if (it.icon) return _ui_icon(ctx, it.icon, x, y, s * .38);
  _ui_icon(ctx, 'question', x, y, s * .36);
}
function _ui_card(ctx, lt, it, cx, cy, cw, ch, fs) {
  const age = lt - (it.t ?? 0); if (age < 0) return;
  const kk = backOut(clamp(age / .25), 2), dy = -(1 - easeOut(clamp(age / .2))) * ch * .9, rot = (1 - clamp(age / .25)) * .3 * (hash1(cx) > .5 ? 1 : -1);
  const R = UI.RARITY[it.rarity] || UI.RARITY.COMMON, S = _ui_S;
  ctx.save(); ctx.globalAlpha *= clamp(age / .08); ctx.translate(cx, cy + dy); ctx.rotate(rot); ctx.scale(lerp(1.25, 1, clamp(age / .2)) * (kk > 1 ? kk : 1), lerp(1.25, 1, clamp(age / .2)) * (kk > 1 ? kk : 1));
  _ui_box(ctx, -cw / 2, -ch / 2, cw, ch, R[0], { r: cw * .12, lw: 4 * S, gloss: .25, hi: .25, dy: 4 * S });
  if (it.rarity === 'PRICELESS') { rrect(ctx, -cw / 2 + 4 * S, -ch / 2 + 4 * S, cw - 8 * S, ch - 8 * S, cw * .1); ctx.lineWidth = 4 * S; ctx.strokeStyle = '#FFFFFF'; ctx.stroke(); }
  rrect(ctx, -cw * .4, -ch * .42, cw * .8, ch * .52, cw * .08); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
  _ui_art(ctx, it, 0, -ch * .16, Math.min(cw * .8, ch * .52), lt);
  _ui_text(ctx, it.name || '???', 0, ch * .19, fs * .58, { fill: '#fff', sw: fs * .14, font: TITLE, maxW: cw * .92 });
  const rt = it.rarity || 'COMMON', rw = Math.min(cw * .92, _ui_tw(ctx, rt, fs * .38, TITLE, 400) + fs * .6);
  rrect(ctx, -rw / 2, ch * .31, rw, fs * .56, fs * .28); ctx.fillStyle = R[1]; ctx.fill(); ctx.lineWidth = 2.5 * S; ctx.strokeStyle = INK; ctx.stroke();
  _ui_text(ctx, rt, 0, ch * .31 + fs * .28, fs * .38, { fill: '#fff', font: TITLE, maxW: rw * .9 });
  if (it.rarity === 'PRICELESS' || it.rarity === 'MYTHIC') _ui_sparkles(ctx, 0, 0, cw * .62, ch * .6, lt, 5, Math.round(cx), '#FFFBE0', fs * .3);
  ctx.restore();
}
// UI.tradeWindow(ctx, lt, {title: 'Trade with SparkleSiren3', avatar: castId, left: [{name, rarity, id|icon|draw, t}], right: [...], accept: lt0, decline: lt0,
//   confirm: 3 (s countdown), value: 0..1 | fn (needle; default = rarity points), x, y, w, h, out})
//   rarity tags COMMON/RARE/EPIC/LEGENDARY/MYTHIC/PRICELESS colour coded; cards fly in at item.t; ACCEPT pressed by a cursor
UI.tradeWindow = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .25, .14); if (!v) return;
  const S = _ui_S * (o.scale || 1), w = o.w ?? W * _ui_pick(.9, .46), h = o.h ?? H * _ui_pick(.45, .6);
  const cx = o.x ?? CX, y = o.y ?? H * _ui_pick(.05, .04), x = cx - w / 2, fs = Math.min(w * .045, 44 * U);
  _ui_push(ctx, cx, y + h / 2, v.s, v.a);
  _ui_box(ctx, x, y, w, h, '#24338A', { r: 32 * S, lw: 6 * S, rim: 'rgba(140,170,255,.35)' });
  const hh = fs * 2.1;
  ctx.save(); rrect(ctx, x, y, w, h, 32 * S); ctx.clip(); ctx.fillStyle = '#1A2466'; ctx.fillRect(x, y, w, hh); ctx.restore();
  seg(ctx, x + 3 * S, y + hh, x + w - 3 * S, y + hh, 3 * S, 'rgba(0,0,0,.4)');
  _ui_avatar(ctx, x + fs * 1.25, y + hh / 2, fs * .68, o.avatar || o.title || 'x', { bg: '#FFE3F0' });
  _ui_text(ctx, o.title || 'Trade', x + fs * 2.3, y + hh / 2, fs * .92, { fill: '#fff', align: 'left', weight: 700, maxW: w - fs * 4.6 });
  _ui_icon(ctx, 'cross', x + w - fs * 1.1, y + hh / 2, fs * .5);
  const accepted = o.accept != null && lt >= o.accept + (o.confirm || 0) + .1, declined = o.decline != null && lt >= o.decline + .1;
  const m = fs * .6, gap = fs * 1.1, colW = (w - m * 2 - gap) / 2, colY = y + hh + fs * .9, colH = h - hh - fs * .9 - fs * 4.9;
  [['left', 'YOUR OFFER', '#3E8BFF'], ['right', 'THEIR OFFER', '#FF8A1F']].forEach(([side, tag, tc], si) => {
    const colX = x + m + si * (colW + gap), items = (o[side] || []);
    _ui_box(ctx, colX, colY, colW, colH, '#141B4E', { r: 20 * S, lw: 4 * S, drop: false, rim: 'rgba(255,255,255,.08)', flat: true });
    const tw = _ui_tw(ctx, tag, fs * .56, TITLE, 400) + fs;
    _ui_box(ctx, colX + colW / 2 - tw / 2, colY - fs * .48, tw, fs * .96, tc, { r: fs * .48, lw: 3.5 * S, drop: false });
    _ui_text(ctx, tag, colX + colW / 2, colY, fs * .56, { fill: '#fff', font: TITLE, sw: fs * .1 });
    const big = items.length === 1 && o.bigSingle !== false;
    const cols = big ? 1 : 2, cg = fs * .4, cw = big ? colW * .72 : (colW - cg * 3) / 2, ch = Math.min(cw * 1.25, big ? colH * .82 : (colH - fs * .9 - cg * 2) / 2);
    items.forEach((it, i) => {
      const cxi = big ? colX + colW / 2 : colX + cg + cw / 2 + (i % cols) * (cw + cg), cyi = big ? colY + colH / 2 + fs * .2 : colY + fs * .7 + ch / 2 + Math.floor(i / cols) * (ch + cg);
      if (cyi + ch / 2 > colY + colH + 2) return;
      _ui_card(ctx, lt, it, cxi, cyi, cw, ch, fs * (big ? 1.4 : 1));
      if (it.rarity === 'PRICELESS') { const bk = pop(lt, (it.t ?? 0) + .35, .25); if (bk > 0) { _ui_push(ctx, colX + colW / 2, colY + colH - fs * .2, bk, 1, -.03); _ui_box(ctx, colX - fs * .2, colY + colH - fs * .95, colW + fs * .4, fs * 1.5, '#FFD447', { r: fs * .75, lw: 5 * S, gloss: .45 }); _ui_text(ctx, 'PRICELESS', colX + colW / 2, colY + colH - fs * .2, fs * .95, { fill: '#fff', sw: fs * .2, stroke: '#9A5B00', font: TITLE }); ctx.restore(); } }
    });
  });
  // swap glyph
  const sx = cx, sy = colY + colH / 2; circle(ctx, sx, sy, fs * .55); ctx.fillStyle = '#2C3A99'; ctx.fill(); ctx.lineWidth = 3.5 * S; ctx.strokeStyle = INK; ctx.stroke();
  for (const d of [-1, 1]) { seg(ctx, sx - fs * .25, sy + d * fs * .14, sx + fs * .25, sy + d * fs * .14, 3.5 * S, '#fff'); _ui_poly(ctx, sx + d * fs * .3, sy + d * fs * .14, fs * .12, 3, d > 0 ? 0 : Math.PI); ctx.fillStyle = '#fff'; ctx.fill(); }
  // trade value bar
  const pts = t => { let L = 0, Rr = 0; for (const it of o.left || []) if (t >= (it.t ?? 0)) L += (UI.RARITY[it.rarity] || UI.RARITY.COMMON)[2]; for (const it of o.right || []) if (t >= (it.t ?? 0)) Rr += (UI.RARITY[it.rarity] || UI.RARITY.COMMON)[2]; return .5 + .46 * Math.tanh((Rr - L) / 8); };
  const val = o.value != null ? clamp(_ui_val(o.value, lt)) : [0, .06, .12, .18, .24].reduce((a, d) => a + pts(lt - d), 0) / 5;
  const by = colY + colH + fs * 1.55, bx0 = x + fs * 1.6, bx1 = x + w - fs * 1.6;
  _ui_text(ctx, 'TRADE VALUE', bx0, by - fs * .7, fs * .44, { fill: 'rgba(255,255,255,.75)', align: 'left', font: TITLE });
  rrect(ctx, bx0, by - fs * .2, bx1 - bx0, fs * .4, fs * .2); const g = ctx.createLinearGradient(bx0, 0, bx1, 0); g.addColorStop(0, '#FF3B5C'); g.addColorStop(.5, '#FFD23F'); g.addColorStop(1, '#3BD16F'); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3 * S; ctx.strokeStyle = INK; ctx.stroke();
  for (const [px, c, l] of [[bx0, '#FF3B5C', 'L'], [bx1, '#3BD16F', 'W']]) { circle(ctx, px, by, fs * .38); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 3 * S; ctx.strokeStyle = INK; ctx.stroke(); _ui_text(ctx, l, px, by, fs * .45, { fill: '#fff', font: TITLE, sw: fs * .08 }); }
  const nx = lerp(bx0 + fs * .5, bx1 - fs * .5, val);
  pathPts(ctx, [[nx - fs * .22, by - fs * .55], [nx + fs * .22, by - fs * .55], [nx, by - fs * .12]]); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3 * S; ctx.strokeStyle = INK; ctx.stroke(); seg(ctx, nx, by - fs * .15, nx, by + fs * .25, 3.5 * S, '#fff');
  // buttons
  const bw = (w - fs * 2.4) / 2, bh = fs * 1.75, btY = y + h - fs * 1.4;
  const pa = o.accept != null ? _ui_presser.peek(lt, o.accept) : 0, pd = o.decline != null ? _ui_presser.peek(lt, o.decline) : 0;
  _ui_button(ctx, x + fs * .9 + bw / 2, btY, bw, bh, declined ? '#A0A6B5' : '#F2384F', 'DECLINE', { size: bh * .5, press: pd });
  let al = 'ACCEPT', acol = '#2BC65E';
  if (o.accept != null && lt >= o.accept + .05 && o.confirm && lt < o.accept + o.confirm + .1) { al = `${Math.max(1, Math.ceil(o.accept + o.confirm - lt))} Confirming...`; acol = '#7FB98F'; }
  if (accepted) al = 'DONE!';
  _ui_button(ctx, x + w - fs * .9 - bw / 2, btY, bw, bh, acol, al, { size: bh * .5, press: pa });
  // completed / declined banner
  if (accepted || declined) {
    const tb = accepted ? o.accept + (o.confirm || 0) + .1 : o.decline + .1, bk = pop(lt, tb, .25), lab = accepted ? 'Trade Completed!' : 'Trade Declined';
    _ui_burst(ctx, cx, y + h * .42, w * .25, w * .5, (lt - tb) / .4, 16, accepted ? '#7CFF9E' : '#FF8A98', 6 * S);
    if (bk > 0) {
      const tw = _ui_tw(ctx, lab, fs * .9, TITLE, 400) + fs * 3.2;
      _ui_push(ctx, cx, y + h * .42, bk, 1, -.03);
      _ui_box(ctx, cx - tw / 2, y + h * .42 - fs * .95, tw, fs * 1.9, accepted ? '#26C966' : '#E8283F', { r: fs * .95, lw: 5 * S, gloss: .35 });
      _ui_icon(ctx, accepted ? 'check' : 'cross', cx - tw / 2 + fs * 1.1, y + h * .42, fs * .62, { col: accepted ? '#159947' : '#B3172E' });
      _ui_text(ctx, lab, cx + fs * .5, y + h * .42, fs * .9, { fill: '#fff', sw: fs * .16, font: TITLE });
      if (accepted) { circle(ctx, cx + tw / 2 - fs * .1, y + h * .42 - fs * .9, fs * .62); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 4 * S; ctx.strokeStyle = INK; ctx.stroke(); _ui_text(ctx, 'W', cx + tw / 2 - fs * .1, y + h * .42 - fs * .9, fs * .72, { fill: '#26C966', font: LUCKY }); }
      ctx.restore();
    }
  }
  if (o.accept != null) _ui_presser(ctx, lt, x + w - fs * .9 - bw * .3, btY + bh * .1, o.accept, { kind: o.cursor || 'hand', size: bh * 1.6 });
  if (o.decline != null) _ui_presser(ctx, lt, x + fs * .9 + bw * .7, btY + bh * .1, o.decline, { kind: o.cursor || 'hand', size: bh * 1.6 });
  ctx.restore();
};
// press amount of a cursor press at tp without drawing (for the button squash)
_ui_presser.peek = (lt, tp, hold = .14) => lt >= tp - .03 && lt <= tp + hold ? Math.sin(Math.PI * inv(tp - .03, tp + hold, lt)) : 0;
// ---------- shop / checks / admin ----------
// UI.shopCard(ctx, lt, {title: 'Buy Item', name, kind: 'Hat', rarity, price, currency: 'robuxLike', id|icon|draw, buy: lt0, x, y, w, out})
//   "Buy Item" store card: item tile, rarity line, price, Cancel / Buy; at o.buy a cursor presses Buy and "Purchased!" pops
UI.shopCard = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .24, .14); if (!v) return;
  const S = _ui_S * (o.scale || 1), w = o.w ?? W * _ui_pick(.84, .4), h = w * .62, cx = o.x ?? CX, cy = o.y ?? H * _ui_pick(.28, .32), x = cx - w / 2, y = cy - h / 2, fs = w * .052;
  const R = UI.RARITY[(o.rarity || 'COMMON').toUpperCase()] || UI.RARITY.COMMON, bought = o.buy != null && lt >= o.buy + .1;
  _ui_push(ctx, cx, cy, v.s, v.a);
  _ui_box(ctx, x, y, w, h, '#232A4A', { r: 30 * S, lw: 6 * S, rim: true });
  _ui_text(ctx, o.title || 'Buy Item', cx, y + fs * 1.1, fs * .95, { fill: '#fff', weight: 700 });
  seg(ctx, x + fs, y + fs * 2.1, x + w - fs, y + fs * 2.1, 2 * S, 'rgba(255,255,255,.12)');
  const ts = h * .5, tx = x + fs * 1.1, tyy = y + fs * 2.6;
  _ui_box(ctx, tx, tyy, ts, ts, R[0], { r: ts * .14, lw: 4 * S, gloss: .3, hi: .3, drop: false });
  _ui_art(ctx, o, tx + ts / 2, tyy + ts / 2, ts * .85, lt);
  const rx = tx + ts + fs * .9;
  _ui_text(ctx, o.name || 'Item', rx, tyy + fs * .7, fs * 1.15, { fill: '#fff', align: 'left', font: TITLE, maxW: x + w - rx - fs });
  _ui_text(ctx, `${o.kind || 'Accessory'} · ${(o.rarity || 'Common')[0].toUpperCase() + (o.rarity || 'common').slice(1).toLowerCase()}`, rx, tyy + fs * 1.9, fs * .7, { fill: R[0], align: 'left', weight: 600 });
  _ui_icon(ctx, o.currency || 'robuxLike', rx + fs * .5, tyy + fs * 3.3, fs * .55);
  _ui_text(ctx, typeof o.price === 'number' ? fmt(o.price) : String(o.price ?? '0'), rx + fs * 1.3, tyy + fs * 3.3, fs * 1.1, { fill: '#fff', align: 'left', font: TITLE });
  const bw = (w - fs * 3.2) / 2, bh = fs * 1.7, by = y + h - fs * 1.5, pb = o.buy != null ? _ui_presser.peek(lt, o.buy) : 0;
  _ui_button(ctx, x + fs * 1.1 + bw / 2, by, bw, bh, '#8E95A6', 'Cancel', { size: bh * .5 });
  _ui_button(ctx, x + w - fs * 1.1 - bw / 2, by, bw, bh, '#2BC65E', bought ? 'Owned' : 'Buy', { size: bh * .52, press: pb });
  if (bought) {
    const bk = pop(lt, o.buy + .1, .25); _ui_burst(ctx, cx, cy, w * .2, w * .45, (lt - o.buy - .1) / .4, 14, '#7CFF9E', 6 * S);
    if (bk > 0) { _ui_push(ctx, cx, cy, bk, 1, -.04); const tw = _ui_tw(ctx, 'Purchased!', fs * 1.2, TITLE, 400) + fs * 3; _ui_box(ctx, cx - tw / 2, cy - fs * 1.1, tw, fs * 2.2, '#26C966', { r: fs * 1.1, lw: 5 * S, gloss: .35 }); _ui_icon(ctx, 'check', cx - tw / 2 + fs * 1.2, cy, fs * .7, { col: '#159947' }); _ui_text(ctx, 'Purchased!', cx + fs * .55, cy, fs * 1.2, { fill: '#fff', sw: fs * .2, font: TITLE }); ctx.restore(); }
  }
  if (o.buy != null) _ui_presser(ctx, lt, x + w - fs * 1.1 - bw * .35, by + bh * .1, o.buy, { kind: o.cursor || 'hand', size: bh * 1.7 });
  ctx.restore();
};
// UI.speedCheck(ctx, lt, {label: 'SPEED CHECK', tag: 'COSMIC', need, you, needLabel: 'NEED', youLabel: 'YOU', fmt, stamp: 0.9, stampText: 'TOO SLOW', pass, x, y, w, out})
//   measured L3 0:57.6: panel fades in 0.2 s, NEED bar fills 0.3 s, YOU bar 0.3 s later, red TOO SLOW stamp slams (2.2x -> 1 in 0.12 s)
UI.speedCheck = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  if (lt < 0) return;
  const q = o.out != null ? clamp((lt - o.out) / .14) : 0; if (q >= 1) return;
  const S = _ui_S * (o.scale || 1), w = o.w ?? W * _ui_pick(.84, .42), h = w * .4, cx = o.x ?? CX, cy = o.y ?? H * _ui_pick(.14, .16), x = cx - w / 2, y = cy - h / 2, fs = w * .05;
  const f = o.fmt || (n => fmt(n)), need = o.need ?? 700000000, you = o.you ?? 12000;
  ctx.save(); ctx.globalAlpha *= clamp(lt / .2) * (1 - q); ctx.translate(cx, cy); ctx.scale(lerp(.94, 1, easeOut(clamp(lt / .2))), lerp(.94, 1, easeOut(clamp(lt / .2)))); ctx.translate(-cx, -cy);
  _ui_box(ctx, x, y, w, h, '#1C2030', { r: 26 * S, lw: 6 * S, rim: true, hi: .1 });
  _ui_icon(ctx, 'bolt', x + fs * 1.1, y + fs * 1.05, fs * .5);
  _ui_text(ctx, o.label || 'SPEED CHECK', x + fs * 1.9, y + fs * 1.05, fs * .78, { fill: '#fff', align: 'left', font: TITLE });
  if (o.tag) { const tw = _ui_tw(ctx, o.tag, fs * .6, TITLE, 400) + fs; _ui_box(ctx, x + w - fs * .8 - tw, y + fs * .55, tw, fs, '#8B4DFF', { r: fs * .5, lw: 3 * S, drop: false, gloss: .3 }); _ui_text(ctx, o.tag, x + w - fs * .8 - tw / 2, y + fs * 1.05, fs * .6, { fill: '#fff', font: TITLE }); }
  const rows = [[o.needLabel || 'NEED', need, 1, .1, ['#FFE66B', '#FFAE1F'], INK], [o.youLabel || 'YOU', you, Math.max(.035, Math.min(1, you / need)), .4, o.pass ? ['#8BFFB0', '#26C966'] : ['#FF8A98', '#E8283F'], '#fff']];
  rows.forEach(([lab, val, full, t0, cols, tc], i) => {
    const ry = y + fs * (2.55 + i * 1.65), bx = x + fs * 3.4, bw = w - fs * 4.2, k = easeOut(clamp((lt - t0) / .3));
    _ui_text(ctx, lab, x + fs * .9, ry, fs * .62, { fill: '#AEB6CC', align: 'left', font: TITLE });
    rrect(ctx, bx, ry - fs * .48, bw, fs * .96, fs * .3); ctx.fillStyle = '#0E111C'; ctx.fill(); ctx.lineWidth = 3 * S; ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.stroke();
    if (k > 0) { rrect(ctx, bx, ry - fs * .48, bw * full * k, fs * .96, fs * .3); ctx.fillStyle = _ui_grad(ctx, ry - fs * .48, ry + fs * .48, cols[0], cols[1]); ctx.fill();
      ctx.save(); ctx.globalAlpha *= clamp((lt - t0) / .1); _ui_text(ctx, f(lerp(0, val, k)), full > .3 ? bx + fs * .4 : bx + bw * full * k + fs * .3, ry, fs * .62, { fill: full > .3 ? tc : '#fff', align: 'left', font: TITLE }); ctx.restore(); }
  });
  const ts = o.stamp ?? .9;
  if (lt >= ts && o.stampText !== false) {
    const a = lt - ts, sk = a < .12 ? lerp(2.2, 1, easeIn(a / .12)) : 1 + .05 * jiggle(a, .12, 6, .4), txt = o.stampText || (o.pass ? 'FAST ENOUGH!' : 'TOO SLOW');
    const sx = x + w * .6, sy = y + h * .66, sfs = fs * 1.2, sw = _ui_tw(ctx, txt, sfs, LUCKY, 400) + sfs, c = o.pass ? '#26C966' : '#FF2D45';
    ctx.save(); ctx.globalAlpha *= clamp(a / .05); ctx.translate(sx, sy); ctx.rotate(-.16); ctx.scale(sk, sk);
    rrect(ctx, -sw / 2, -sfs * .8, sw, sfs * 1.6, sfs * .25); ctx.fillStyle = rgba(c, .18); ctx.fill(); ctx.lineWidth = 7 * S; ctx.strokeStyle = c; ctx.stroke();
    _ui_text(ctx, txt, 0, sfs * .03, sfs, { fill: c, font: LUCKY, sw: 4 * S, stroke: '#fff' });
    ctx.restore();
  }
  ctx.restore();
};
const _ui_MONO = s => `700 ${s.toFixed(1)}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
// UI.adminPanel(ctx, lt, {title: 'ADMIN PANEL', lines: [{t, text, col}], cps: 40, cmds: ['FLY', 'BAN', 'KICK', 'GOD MODE'], press: {i, t}, x, y, w, h, out})
//   hacker / admin console: neon-green terminal, typed command lines with a block cursor, a grid of command buttons
UI.adminPanel = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .22, .14); if (!v) return;
  const S = _ui_S * (o.scale || 1), w = o.w ?? W * _ui_pick(.88, .42), h = o.h ?? H * _ui_pick(.38, .52), x = o.x ?? (W - w) / 2, y = o.y ?? H * _ui_pick(.06, .07), fs = w * _ui_pick(.042, .036), G = o.col || '#39FF88';
  _ui_push(ctx, x + w / 2, y + h / 2, v.s, v.a);
  ctx.save(); ctx.shadowColor = G; ctx.shadowBlur = 24 * S; rrect(ctx, x, y, w, h, 22 * S); ctx.fillStyle = '#0B0F14'; ctx.fill(); ctx.restore();
  rrect(ctx, x, y, w, h, 22 * S); ctx.lineWidth = 6 * S; ctx.strokeStyle = INK; ctx.stroke(); rrect(ctx, x + 4 * S, y + 4 * S, w - 8 * S, h - 8 * S, 19 * S); ctx.lineWidth = 3 * S; ctx.strokeStyle = G; ctx.stroke();
  const hb = fs * 2; ctx.save(); rrect(ctx, x + 6 * S, y + 6 * S, w - 12 * S, hb, 17 * S); ctx.clip(); ctx.fillStyle = '#16301F'; ctx.fillRect(x, y, w, hb + 6 * S); ctx.restore();
  ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { circle(ctx, x + fs * (1.2 + i * .9), y + 6 * S + hb / 2, fs * .3); ctx.fillStyle = c; ctx.fill(); });
  _ui_text(ctx, o.title || 'ADMIN PANEL', x + w / 2, y + 6 * S + hb / 2, fs * .95, { fill: G, font: TITLE });
  // console lines
  const cps = o.cps ?? 40, lh = fs * 1.35, cmds = o.cmds || [], gridH = cmds.length ? Math.ceil(cmds.length / 2) * fs * 2.3 + fs * .6 : 0;
  const ly0 = y + hb + fs * 1.5, maxL = Math.max(1, Math.floor((h - hb - gridH - fs * 2) / lh));
  const vis = (o.lines || []).filter(l => (l.t ?? 0) <= lt).slice(-maxL);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  vis.forEach((l, i) => {
    const str = (l.prompt ?? '> ') + l.text, n = clamp(Math.floor((lt - (l.t ?? 0)) * cps), 0, str.length), py = ly0 + i * lh;
    ctx.font = _ui_MONO(fs); ctx.fillStyle = l.col || G; ctx.fillText(str.slice(0, n), x + fs * .9, py);
    if (i === vis.length - 1 && (n < str.length || Math.floor(lt / .45) % 2 === 0)) { const cw = ctx.measureText(str.slice(0, n)).width; ctx.fillStyle = G; ctx.fillRect(x + fs * .9 + cw + 2 * S, py - fs * .5, fs * .6, fs); }
  });
  // command buttons
  cmds.forEach((c, i) => {
    const bw = (w - fs * 2.6) / 2, bh = fs * 1.85, bx = x + fs * .9 + (i % 2) * (bw + fs * .8), byy = y + h - gridH + Math.floor(i / 2) * fs * 2.3;
    const on = o.press && o.press.i === i && lt >= o.press.t, pk = o.press && o.press.i === i ? _ui_presser.peek(lt, o.press.t) : 0;
    rrect(ctx, bx, byy + pk * 4 * S, bw, bh, fs * .4); ctx.fillStyle = on ? G : 'rgba(57,255,136,.08)'; ctx.fill(); ctx.lineWidth = 3 * S; ctx.strokeStyle = G; ctx.stroke();
    _ui_text(ctx, c, bx + bw / 2, byy + bh / 2 + pk * 4 * S, fs * 1.0, { fill: on ? '#0B0F14' : G, font: TITLE, maxW: bw * .9 });
  });
  ctx.restore();
  if (o.press && cmds.length) { const i = o.press.i, bw = (w - fs * 2.6) / 2; _ui_presser(ctx, lt, x + fs * .9 + (i % 2) * (bw + fs * .8) + bw * .6, y + h - gridH + Math.floor(i / 2) * fs * 2.3 + fs, o.press.t, { kind: 'arrow', size: fs * 2.6 }); }
};
// UI.emoteWheel(ctx, lt, {x, y, r, items: ['happy', 'sad', 'angry', 'laugh', 'love', 'shock', 'cool', 'dizzy'] | [{face, label}], sel: i | fn | [[t, i]...], label: 'Emotes', out})
//   radial emote menu: opens with a spin-pop (0.25 s); the selected slot is ringed blue and named in the centre
UI.emoteWheel = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .25, .14); if (!v) return;
  const S = _ui_S * (o.scale || 1), r = o.r ?? W * _ui_pick(.24, .11), cx = o.x ?? W * _ui_pick(.7, .78), cy = o.y ?? H * _ui_pick(.3, .32);
  const items = (o.items || ['happy', 'laugh', 'love', 'cool', 'shock', 'sad', 'angry', 'dizzy']).map(it => typeof it === 'string' ? { face: it, label: it[0].toUpperCase() + it.slice(1) } : it);
  const sel = o.sel != null ? Math.round(_ui_val(o.sel, lt)) : -1, selAge = o.sel != null ? _ui_change(t => Math.round(_ui_val(o.sel, t)), String, lt).age : 9;
  _ui_push(ctx, cx, cy, v.s, v.a, (1 - easeOut(v.k)) * -.6);
  circle(ctx, cx, cy, r); ctx.fillStyle = 'rgba(20,24,46,.88)'; ctx.fill(); ctx.lineWidth = 5 * S; ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, cx, cy, r - 5 * S); ctx.lineWidth = 2.5 * S; ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.stroke();
  circle(ctx, cx, cy, r * .34); ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill(); ctx.lineWidth = 2.5 * S; ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.stroke();
  const n = items.length, fsz = r * .3;
  items.forEach((it, i) => {
    const a = -Math.PI / 2 + i * TAU / n, px = cx + Math.cos(a) * r * .67, py = cy + Math.sin(a) * r * .67, on = i === sel;
    const sk = on ? 1.15 + .08 * jiggle(selAge, 0, 5, .4) : 1;
    if (on) { rrect(ctx, px - fsz * .72 * sk, py - fsz * .72 * sk, fsz * 1.44 * sk, fsz * 1.44 * sk, fsz * .36); ctx.fillStyle = '#3E8BFF'; ctx.fill(); ctx.lineWidth = 4 * S; ctx.strokeStyle = '#fff'; ctx.stroke(); }
    _ui_face(ctx, px, py, fsz * sk, it.face);
  });
  const lab = sel >= 0 && items[sel] ? items[sel].label : (o.label || 'Emotes');
  _ui_text(ctx, lab, cx, cy, r * .17, { fill: '#fff', font: TITLE, maxW: r * .6 });
  ctx.restore();
};

// ---------- notifications + dialogs ----------
// UI.toast(ctx, lt, {title: '+1 Gem', text: 'You winked!', icon: 'robuxLike', i: stack index, x (right edge), y, w, close: true, out})
//   game notification card: slides in from the right in 0.2 s, stacks downward by i, slides out in 0.15 s
UI.toast = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  if (lt < 0) return;
  const q = o.out != null ? clamp((lt - o.out) / .15) : 0; if (q >= 1) return;
  const S = _ui_S * (o.scale || 1), w = o.w ?? W * _ui_pick(.6, .27), h = o.h ?? 82 * S, gap = 10 * S;
  const xr = o.x ?? W - 22 * S, y = (o.y ?? H * _ui_pick(.095, .13)) + (o.i || 0) * (h + gap);
  const dx = (1 - backOut(clamp(lt / .2), 1.2)) * (w + 40 * S) + easeIn(q) * (w + 40 * S), x = xr - w + dx;
  ctx.save(); ctx.globalAlpha *= clamp(lt / .08);
  _ui_glass(ctx, x, y, w, h, { r: 16 * S });
  const ts = h * .66; rrect(ctx, x + h * .17, y + h * .17, ts, ts, 12 * S); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill();
  _ui_icon(ctx, o.icon || 'robuxLike', x + h * .17 + ts / 2, y + h / 2, ts * .34);
  _ui_text(ctx, o.title || 'Notification', x + h * 1.0, y + h * (o.text ? .36 : .5), h * .3, { fill: '#fff', align: 'left', weight: 700, maxW: w - h * 1.5 });
  if (o.text) _ui_text(ctx, o.text, x + h * 1.0, y + h * .67, h * .22, { fill: 'rgba(255,255,255,.65)', align: 'left', weight: 600, maxW: w - h * 1.5 });
  if (o.close !== false) { const cx = x + w - h * .22, cy = y + h * .24, d = h * .07; seg(ctx, cx - d, cy - d, cx + d, cy + d, 2.5 * S, 'rgba(255,255,255,.6)'); seg(ctx, cx + d, cy - d, cx - d, cy + d, 2.5 * S, 'rgba(255,255,255,.6)'); }
  ctx.restore();
};
// UI.notify(ctx, lt, {text, icon, kind: 'info'|'good'|'warn', y, size, cps (typewriter), out}) top-centre system banner that drops in
//   ('Welcome to school!', 'VOTE RECEIVED', red 'SERVER SHUTTING DOWN' pulses)
UI.notify = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  if (lt < 0) return;
  const q = o.out != null ? clamp((lt - o.out) / .15) : 0; if (q >= 1) return;
  const S = _ui_S * (o.scale || 1), fs = o.size ?? 36 * S, kind = o.kind || 'info', text = o.text || '';
  const col = kind === 'warn' ? '#E8283F' : kind === 'good' ? '#22B45A' : 'rgba(22,26,52,.92)', icon = o.icon ?? (kind === 'warn' ? '!' : kind === 'good' ? 'check' : null);
  const iw = icon ? fs * 1.3 : 0, tw = Math.min(W * .9 - iw - fs * 1.6, _ui_tw(ctx, text, fs, TITLE, 400)), pw = tw + iw + fs * 1.6, ph = fs * 1.9;
  const yc = o.y ?? H * _ui_pick(.125, .13), dy = -(1 - backOut(clamp(lt / .22), 1.4)) * (yc + ph) - easeIn(q) * (yc + ph);
  const pulse = kind === 'warn' ? 1 + .03 * Math.sin(lt * 10) : 1;
  _ui_push(ctx, CX, yc + dy, pulse, clamp(lt / .08));
  _ui_box(ctx, CX - pw / 2, yc + dy - ph / 2, pw, ph, col, { r: ph * .3, lw: 4.5 * S, rim: true, gloss: kind === 'info' ? false : .25 });
  if (icon) _ui_icon(ctx, icon, CX - pw / 2 + fs * .5 + iw / 2, yc + dy, fs * .5, { col: kind === 'warn' ? '#FFC93C' : undefined });
  if (o.cps) _ui_type(ctx, lt, text, CX - pw / 2 + fs * .8 + iw, yc + dy, { size: fs, font: TITLE, cps: o.cps, cursor: true });
  else _ui_text(ctx, text, CX + iw / 2, yc + dy, fs, { fill: '#fff', font: TITLE, maxW: tw, sw: kind === 'info' ? 0 : fs * .1 });
  ctx.restore();
};
// UI.modal(ctx, lt, {title: 'Are you sure?', text, icon, buttons: [{label: 'YES', col}, {label: 'NO', col}], press: {i, t}, cursor: 'arrow', cps, x, y, w, out})
//   dark game dialog with glossy buttons; o.press clicks a button with the cursor (ring + squash)
UI.modal = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .24, .14); if (!v) return;
  const S = _ui_S * (o.scale || 1), w = o.w ?? W * _ui_pick(.82, .4), fs = w * .055, cx = o.x ?? CX, cy = o.y ?? H * _ui_pick(.32, .36);
  const lines = o.text ? _ui_wrap(ctx, o.text, w - fs * 2, fs * .8, UIF, 600) : [], ih = o.icon ? fs * 2.6 : 0;
  const btns = o.buttons || [{ label: 'YES', col: '#2BC65E' }, { label: 'NO', col: '#8E95A6' }];
  const h = fs * 1.4 + ih + fs * 1.4 + lines.length * fs * 1.1 + fs * .9 + fs * 2.1 + fs * 1.0, x = cx - w / 2, y = cy - h / 2;
  _ui_push(ctx, cx, cy, v.s, v.a);
  _ui_box(ctx, x, y, w, h, o.col || '#232A4A', { r: 30 * S, lw: 6 * S, rim: true });
  let yy = y + fs * 1.2;
  if (o.icon) { _ui_icon(ctx, o.icon, cx, yy + fs, fs * 1.0); yy += ih; }
  _ui_text(ctx, o.title || 'Are you sure?', cx, yy + fs * .2, fs * 1.15, { fill: '#fff', font: TITLE, maxW: w - fs * 2 }); yy += fs * 1.4;
  if (o.cps) _ui_type(ctx, lt, o.text, cx, yy + fs * .3, { size: fs * .8, weight: 600, cps: o.cps, t0: o.t0 ?? .25, maxW: w - fs * 2, align: 'center', col: 'rgba(255,255,255,.85)', lh: fs * 1.1, cursor: false });
  else lines.forEach((l, i) => _ui_text(ctx, l, cx, yy + fs * .3 + i * fs * 1.1, fs * .8, { fill: 'rgba(255,255,255,.85)', weight: 600 }));
  yy += lines.length * fs * 1.1 + fs * .9;
  const n = btns.length, bw = (w - fs * 1.6 - (n - 1) * fs * .7) / n, bh = fs * 2.0;
  btns.forEach((b, i) => { const bx = x + fs * .8 + bw / 2 + i * (bw + fs * .7), pk = o.press && o.press.i === i ? _ui_presser.peek(lt, o.press.t) : 0; _ui_button(ctx, bx, yy + bh / 2, bw, bh, b.col || (i ? '#8E95A6' : '#2BC65E'), b.label, { size: bh * .44, press: pk }); });
  ctx.restore();
  if (o.press) { const i = o.press.i, bx = x + fs * .8 + bw / 2 + i * (bw + fs * .7); _ui_presser(ctx, lt, bx + bw * .15, yy + bh * .55, o.press.t, { kind: o.cursor || 'arrow', size: bh * 1.4 }); }
};
// UI.banScreen(ctx, lt, {title: 'BANNED!', reason: 'Too much fun', time: 'Ban length: 99 years', button: 'OK', dim: .65, out}) full-screen ban card, shakes on entry
UI.banScreen = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .26, .16); if (!v) return;
  const S = _ui_S * (o.scale || 1);
  ctx.save(); ctx.globalAlpha *= v.a; ctx.fillStyle = `rgba(14,8,22,${o.dim ?? .65})`; ctx.fillRect(0, 0, W, H); ctx.restore();
  const w = W * _ui_pick(.86, .44), fs = w * .06, h = fs * 10.5, cx = CX + (lt < .5 ? Math.sin(lt * 70) * 14 * S * (1 - lt / .5) : 0), cy = o.y ?? H * _ui_pick(.33, .42), x = cx - w / 2, y = cy - h / 2;
  _ui_push(ctx, cx, cy, v.s, v.a);
  _ui_box(ctx, x, y, w, h, '#2A2233', { r: 34 * S, lw: 7 * S, rim: true });
  ctx.save(); rrect(ctx, x, y, w, h, 34 * S); ctx.clip(); ctx.fillStyle = '#E8283F'; ctx.fillRect(x, y, w, fs * 3); ctx.fillStyle = 'rgba(0,0,0,.15)'; for (let i = 0; i < 12; i++) { ctx.save(); ctx.translate(x + i * fs * 1.8, y); ctx.rotate(.5); ctx.fillRect(0, -fs * 2, fs * .7, fs * 6); ctx.restore(); } ctx.restore();
  seg(ctx, x, y + fs * 3, x + w, y + fs * 3, 5 * S, INK);
  // gavel / hammer glyph
  ctx.save(); ctx.translate(cx, y + fs * 3); ctx.rotate(-.6 + .25 * jiggle(lt, .1, 3, .3));
  rrect(ctx, -fs * .2, -fs * .2, fs * .4, fs * 2.2, fs * .15); ctx.fillStyle = '#A8693F'; ctx.fill(); ctx.lineWidth = 4 * S; ctx.strokeStyle = INK; ctx.stroke();
  rrect(ctx, -fs * 1.0, -fs * .9, fs * 2.0, fs * .9, fs * .2); ctx.fillStyle = '#C9D2DE'; ctx.fill(); ctx.stroke(); ctx.restore();
  _ui_text(ctx, o.title || 'BANNED!', cx, y + fs * 5.1, fs * 1.7, { fill: '#FF4A5E', font: LUCKY, sw: fs * .22 });
  _ui_text(ctx, o.reason ? `Reason: ${o.reason}` : 'You have been banned', cx, y + fs * 6.6, fs * .72, { fill: '#fff', weight: 700, maxW: w - fs * 2 });
  _ui_text(ctx, o.time || 'Ban length: FOREVER', cx, y + fs * 7.6, fs * .62, { fill: 'rgba(255,255,255,.6)', weight: 600, maxW: w - fs * 2 });
  _ui_button(ctx, cx, y + h - fs * 1.4, w * .4, fs * 1.7, '#8E95A6', o.button || 'OK', { size: fs * .75 });
  ctx.restore();
};
// UI.loading(ctx, lt, {progress: 0..1 | fn | {from, to, t0, t1}, title: 'Loading...', tip, full: true, bg: [c0, c1], out})
//   full-screen game loading screen (spinning block logo, title, bar with %) or, with full: false, a small centred spinner card
UI.loading = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  if (lt < 0) return;
  const q = o.out != null ? clamp((lt - o.out) / .2) : 0; if (q >= 1) return;
  const S = _ui_S * (o.scale || 1), p = clamp(_ui_val(o.progress ?? { from: 0, to: 1, t0: 0, t1: 2 }, lt)), full = o.full !== false;
  ctx.save(); ctx.globalAlpha *= (full ? 1 : clamp(lt / .15)) * (1 - q);
  if (full) { const bg = o.bg || ['#3240A8', '#6A3FD6']; ctx.fillStyle = _ui_grad(ctx, 0, H, bg[0], bg[1]); ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha *= .12; for (let i = 0; i < 9; i++) { ctx.save(); ctx.translate(W * hash1(i * 3), H * hash1(i * 7)); ctx.rotate(lt * .4 + i); rrect(ctx, -60 * S, -60 * S, 120 * S, 120 * S, 26 * S); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore(); } ctx.globalAlpha /= .12; }
  const cy = full ? H * .4 : H * _ui_pick(.32, .36), bs = full ? 150 * S : 90 * S;
  if (!full) _ui_box(ctx, CX - W * _ui_pick(.32, .16), cy - bs * 1.2, W * _ui_pick(.64, .32), bs * 3.3, 'rgba(22,26,52,.92)', { r: 30 * S, lw: 5 * S, rim: true });
  ctx.save(); ctx.translate(CX, cy - Math.abs(Math.sin(lt * 5)) * bs * .12); ctx.rotate(Math.sin(lt * 5) * .25);
  _ui_box(ctx, -bs / 2, -bs / 2, bs, bs, '#FFFFFF', { r: bs * .22, lw: 6 * S, drop: false, gloss: .4 });
  _ui_star(ctx, 0, 0, bs * .34, 4, .38); ctx.fillStyle = o.logoCol || '#FF5E7E'; ctx.fill(); ctx.lineWidth = 4 * S; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
  _ui_text(ctx, o.title || 'Loading...', CX, cy + bs * 1.05, bs * (full ? .36 : .4), { fill: '#fff', font: TITLE, sw: full ? bs * .06 : 0 });
  const bw = full ? W * _ui_pick(.7, .4) : W * _ui_pick(.5, .25), bh = 26 * S, by = cy + bs * 1.55;
  rrect(ctx, CX - bw / 2, by, bw, bh, bh / 2); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill(); ctx.lineWidth = 4 * S; ctx.strokeStyle = INK; ctx.stroke();
  if (p > 0) { rrect(ctx, CX - bw / 2 + 4 * S, by + 4 * S, Math.max(bh - 8 * S, (bw - 8 * S) * p), bh - 8 * S, (bh - 8 * S) / 2); ctx.fillStyle = _ui_grad(ctx, by, by + bh, '#8CFFB4', '#22C46E'); ctx.fill(); }
  _ui_text(ctx, Math.round(p * 100) + '%', full ? CX + bw / 2 + 50 * S : CX, full ? by + bh / 2 : by + bh + 26 * S, 30 * S, { fill: '#fff', font: TITLE });
  if (o.tip && full) _ui_text(ctx, o.tip, CX, H * _ui_pick(.86, .86), 30 * S, { fill: 'rgba(255,255,255,.8)', weight: 600, maxW: W * .85 });
  ctx.restore();
};
// UI.error(ctx, lt, {title: 'Disconnected', text, code: 'Error Code: 42-OOF', button: 'Reconnect', button2: 'Leave', press: {i, t}, out}) grey connection-error dialog
UI.error = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .22, .14); if (!v) return;
  const S = _ui_S * (o.scale || 1), w = W * _ui_pick(.84, .4), fs = w * .052, cx = CX + (lt < .3 ? Math.sin(lt * 80) * 8 * S * (1 - lt / .3) : 0), cy = o.y ?? H * _ui_pick(.32, .38);
  const lines = _ui_wrap(ctx, o.text || 'The game server went to sleep. Try again?', w - fs * 2.4, fs * .78, UIF, 600), h = fs * (6.6 + lines.length * 1.1), x = cx - w / 2, y = cy - h / 2;
  ctx.save(); ctx.globalAlpha *= v.a * .45; ctx.fillStyle = '#0E0A16'; ctx.fillRect(0, 0, W, H); ctx.restore();
  _ui_push(ctx, cx, cy, v.s, v.a);
  _ui_box(ctx, x, y, w, h, '#EEF0F4', { r: 26 * S, lw: 6 * S });
  pathPts(ctx, [[x + fs * 1.5, y + fs * .55], [x + fs * 2.35, y + fs * 2.0], [x + fs * .65, y + fs * 2.0]]); ctx.fillStyle = '#FFC93C'; ctx.fill(); ctx.lineWidth = 4 * S; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke();
  _ui_text(ctx, '!', x + fs * 1.5, y + fs * 1.5, fs * .95, { fill: INK, font: TITLE });
  _ui_text(ctx, o.title || 'Disconnected', x + fs * 2.8, y + fs * 1.35, fs * 1.05, { fill: INK, align: 'left', font: TITLE });
  seg(ctx, x + fs, y + fs * 2.6, x + w - fs, y + fs * 2.6, 2 * S, '#D5D9E2');
  lines.forEach((l, i) => _ui_text(ctx, l, cx, y + fs * (3.4 + i * 1.1), fs * .78, { fill: '#4B4F5E', weight: 600 }));
  _ui_text(ctx, o.code || '(Error Code: 42-OOF)', cx, y + fs * (3.5 + lines.length * 1.1), fs * .6, { fill: '#8E95A6', weight: 600 });
  const bw = (w - fs * 2.6) / 2, bh = fs * 1.6, by = y + h - fs * 1.35;
  [o.button2 || 'Leave', o.button || 'Reconnect'].forEach((l, i) => _ui_button(ctx, x + fs * .9 + bw / 2 + i * (bw + fs * .8), by, bw, bh, i ? '#3E8BFF' : '#A0A6B5', l, { size: bh * .42, press: o.press && o.press.i === i ? _ui_presser.peek(lt, o.press.t) : 0 }));
  ctx.restore();
};

// ---------- speech + labels ----------
function _ui_bubbleGeom(ctx, o, bw, bh, tl) {
  const S = _ui_S, m = 16 * S, tail = o.tail || 'down', x = o.x ?? CX, y = o.y ?? H * .3;
  let bx, by;
  if (tail === 'down') { bx = x - bw * (o.off ?? .35); by = y - tl - bh; }
  else if (tail === 'up') { bx = x - bw * (o.off ?? .35); by = y + tl; }
  else if (tail === 'left') { bx = x + tl; by = y - bh * (o.off ?? .7); }
  else { bx = x - tl - bw; by = y - bh * (o.off ?? .7); }
  bx = clamp(bx, m, W - m - bw); by = clamp(by, m, H - m - bh);
  return { x, y, bx, by, tail };
}
function _ui_tailPts(g, bw, bh, tl) {
  const { x, y, bx, by, tail } = g, b = Math.min(tl * .75, bw * .2);
  if (tail === 'down' || tail === 'up') { const ex = clamp(x + (tail === 'down' ? 0 : 0), bx + b * 1.4, bx + bw - b * 1.4), ey = tail === 'down' ? by + bh - 2 : by + 2; return [[ex - b * .9, ey], [x, y], [ex + b * .5, ey]]; }
  const ey = clamp(y - tl * .2, by + b * 1.2, by + bh - b * 1.2), ex = tail === 'left' ? bx + 2 : bx + bw - 2; return [[ex, ey - b * .55], [x, y], [ex, ey + b * .55]];
}
// UI.speech(ctx, lt, {x, y (tail tip), text, tail: 'down'|'left'|'right'|'up', w (max), size, col, fg, cps, dots, off, out, scale})
//   white rounded speech bubble that pops from its tail tip (0.22 s backOut); dots: true = typing "..." bubble
UI.speech = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .22, .12); if (!v) return;
  const S = _ui_S * (o.scale || 1), fs = o.size ?? 36 * S, maxW = o.w ?? W * _ui_pick(.66, .32), pad = fs * .7, lh = fs * 1.18;
  const lines = o.dots ? [] : _ui_wrap(ctx, o.text || '', maxW - pad * 2, fs, UIF, 700);
  const tw = lines.reduce((a, l) => Math.max(a, _ui_tw(ctx, l, fs, UIF, 700)), 0), bw = o.dots ? fs * 3.4 : tw + pad * 2, bh = o.dots ? fs * 1.9 : lines.length * lh + pad * 1.3, tl = fs * .95;
  const g = _ui_bubbleGeom(ctx, o, bw, bh, tl), tp = _ui_tailPts(g, bw, bh, tl), lw = 5 * S, col = o.col || '#FFFFFF';
  _ui_push(ctx, g.x, g.y, v.s, v.a);
  ctx.fillStyle = 'rgba(32,16,40,.2)'; rrect(ctx, g.bx, g.by + 6 * S, bw, bh, Math.min(bh / 2, fs * .9)); ctx.fill();
  ctx.lineJoin = 'round'; ctx.lineWidth = lw * 2; ctx.strokeStyle = INK;
  rrect(ctx, g.bx, g.by, bw, bh, Math.min(bh / 2, fs * .9)); ctx.stroke(); pathPts(ctx, tp); ctx.stroke();
  ctx.fillStyle = col; rrect(ctx, g.bx, g.by, bw, bh, Math.min(bh / 2, fs * .9)); ctx.fill(); pathPts(ctx, tp); ctx.fill();
  const cx = g.bx + bw / 2, ty = g.by + bh / 2 - (lines.length - 1) * lh / 2;
  if (o.dots) for (let i = 0; i < 3; i++) { const b = Math.max(0, Math.sin((lt * 2.4 - i * .18) * TAU)); circle(ctx, cx + (i - 1) * fs * .85, g.by + bh / 2 - b * fs * .22, fs * .24); ctx.fillStyle = o.fg || '#6A6378'; ctx.fill(); }
  else if (o.cps) _ui_type(ctx, lt, o.text, cx, ty, { size: fs, cps: o.cps, t0: o.t0 || 0, maxW: maxW - pad * 2, align: 'center', col: o.fg || INK, lh, cursor: false });
  else lines.forEach((l, i) => _ui_text(ctx, l, cx, ty + i * lh, fs, { fill: o.fg || INK, weight: 700 }));
  ctx.restore();
};
// UI.thought(ctx, lt, {x, y (point the bubbles trail to), text, side: 'left'|'right', w, size, out}) cloud thought bubble with trailing puffs
UI.thought = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .26, .12); if (!v) return;
  const S = _ui_S * (o.scale || 1), fs = o.size ?? 34 * S, maxW = o.w ?? W * _ui_pick(.6, .3), pad = fs * .9, lh = fs * 1.18;
  const lines = _ui_wrap(ctx, o.text || '', maxW - pad * 2, fs, UIF, 700), tw = lines.reduce((a, l) => Math.max(a, _ui_tw(ctx, l, fs, UIF, 700)), 0);
  const bw = tw + pad * 2, bh = lines.length * lh + pad * 1.4, sd = o.side === 'left' ? -1 : 1, x = o.x ?? CX, y = o.y ?? H * .35;
  const m = 16 * S + fs * .75, bx = clamp(x + sd * fs * 1.2 - (sd > 0 ? 0 : bw), m, W - m - bw), by = clamp(y - fs * 2.6 - bh, m, H - bh);
  const cx = bx + bw / 2, cy = by + bh / 2, puffs = [];
  const n = Math.max(8, Math.round((bw + bh) / (fs * .9)));
  for (let i = 0; i < n; i++) { const a = i / n * TAU, r = fs * (.55 + .18 * hash1(i * 5.3)); puffs.push([cx + Math.cos(a) * (bw / 2 - fs * .15), cy + Math.sin(a) * (bh / 2 - fs * .1), r]); }
  _ui_push(ctx, x, y, v.s, v.a);
  const trail = [[x + sd * fs * .2, y - fs * .25, fs * .2], [x + sd * fs * .65, y - fs * 1.05, fs * .32]];
  ctx.lineWidth = 10 * S; ctx.strokeStyle = INK;
  for (const [px, py, r] of [...puffs, ...trail]) { circle(ctx, px, py, r); ctx.stroke(); }
  rrect(ctx, bx, by, bw, bh, Math.min(bw, bh) * .4); ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  for (const [px, py, r] of [...puffs, ...trail]) { circle(ctx, px, py, r); ctx.fill(); }
  rrect(ctx, bx, by, bw, bh, Math.min(bw, bh) * .4); ctx.fill();
  lines.forEach((l, i) => _ui_text(ctx, l, cx, cy - (lines.length - 1) * lh / 2 + i * lh, fs, { fill: o.fg || '#5A4E6A', weight: 700 }));
  ctx.restore();
};
// UI.label(ctx, lt, {x, y, text, col, size, style: 'text'|'pill'|'tag', icon, arrow: true, rot, bob: true, out})
//   bold floating prop label (pops in 0.2 s, gentle bob, optional bouncing down-arrow to the prop)
UI.label = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  const v = _ui_vis(lt, o, .2, .12); if (!v) return;
  const S = _ui_S * (o.scale || 1), fs = o.size ?? 54 * S, style = o.style || 'text', col = o.col || '#FFFFFF', text = o.text || '';
  const x = o.x ?? CX, y = (o.y ?? H * .3) + (o.bob !== false ? Math.sin(lt * 2.6) * 4 * S : 0), rot = (o.rot ?? -.03) + (1 - clamp(lt / .2)) * .12;
  const tw = _ui_tw(ctx, text, fs, TITLE, 400), iw = o.icon ? fs * 1.05 : 0;
  _ui_push(ctx, x, y, v.s, v.a, rot);
  if (o.arrow) { const ay = y + fs * (style === 'text' ? .7 : .95) + Math.abs(Math.sin(lt * 5)) * 8 * S; pathPts(ctx, [[x - fs * .32, ay], [x + fs * .32, ay], [x, ay + fs * .42]]); ctx.fillStyle = style === 'text' ? col : (o.col || '#FFD93B'); ctx.fill(); ctx.lineWidth = 5 * S; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(); }
  if (style === 'text') {
    if (o.icon) _ui_icon(ctx, o.icon, x - tw / 2 - iw * .2, y, fs * .45);
    _ui_text(ctx, text, x + iw / 2, y, fs, { fill: col, sw: fs * .2, font: TITLE, shadow: true });
  } else {
    const pw = tw + iw + fs * 1.1, ph = fs * 1.45, fill = style === 'tag' ? 'rgba(22,26,52,.92)' : (o.col || '#8B4DFF');
    _ui_box(ctx, x - pw / 2, y - ph / 2, pw, ph, fill, { r: ph * .32, lw: 4.5 * S, gloss: style === 'pill' ? .3 : false, rim: style === 'tag' });
    if (o.icon) _ui_icon(ctx, o.icon, x - pw / 2 + fs * .55 + iw * .35, y, fs * .42);
    _ui_text(ctx, text, x + iw / 2, y, fs * .9, { fill: style === 'tag' ? (o.fg || '#FFD93B') : '#fff', sw: style === 'pill' ? fs * .14 : 0, font: TITLE });
  }
  ctx.restore();
};
// ---------- V13: rarity tag + alarm (episode 3, reusable) ----------
// UI.rarityTag(ctx, lt, {x, y, rarity 'COMMON'..'MYTHIC'|'PRICELESS', text (default the rarity), sub (small line under,
//   e.g. "DAD'S EGG"), stars (default by rarity 1..5), size, out})
//   loot-drop badge: slams in (2.2x -> 1 in 0.16 s, the S8 stamp timing), star row pops one per 2 frames, a shine sweeps
//   across every 1.4 s, MYTHIC / LEGENDARY get a pulsing glow. Screen space, keep it out of the caption band (UI.captionBand).
UI.rarityTag = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  if (lt < 0) return; let a = 1;
  if (o.out != null && lt >= o.out) { a = 1 - clamp((lt - o.out) / .14); if (a <= 0) return; }
  const key = (o.rarity || 'COMMON').toUpperCase(), R = UI.RARITY[key] || UI.RARITY.COMMON, S = _ui_S * (o.scale || 1);
  const fs = o.size ?? 50 * S, label = o.text || key, nStar = o.stars ?? ({ COMMON: 1, RARE: 2, EPIC: 3, LEGENDARY: 4, MYTHIC: 5, PRICELESS: 5 }[key] || 1);
  const x = o.x ?? CX, y = o.y ?? H * .22, k = clamp(lt / .16), s = k < 1 ? lerp(2.2, 1, easeOut(k)) : 1 + .04 * Math.exp(-(lt - .16) * 9) * Math.sin((lt - .16) * 30);
  const tw = _ui_tw(ctx, label, fs, TITLE, 400), pw = tw + fs * 1.4, ph = fs * 1.5;
  ctx.save(); ctx.globalAlpha *= a * clamp(lt / .05); ctx.translate(x, y); ctx.rotate(o.rot ?? -.035); ctx.scale(s, s);
  if (key === 'MYTHIC' || key === 'LEGENDARY' || key === 'PRICELESS') { const g = ctx.createRadialGradient(0, 0, ph * .3, 0, 0, pw * .75); g.addColorStop(0, rgba(R[0], .55 + .2 * Math.sin(lt * 6))); g.addColorStop(1, rgba(R[0], 0)); ctx.fillStyle = g; ctx.fillRect(-pw, -pw * .6, pw * 2, pw * 1.2); }
  _ui_box(ctx, -pw / 2, -ph / 2, pw, ph, R[1], { r: ph * .3, lw: 5 * S, gloss: false });
  _ui_box(ctx, -pw / 2 + 6 * S, -ph / 2 + 6 * S, pw - 12 * S, ph - 12 * S, R[0], { r: ph * .26, lw: 0, gloss: .35 });
  ctx.save(); rrect(ctx, -pw / 2, -ph / 2, pw, ph, ph * .3); ctx.clip();
  const sw = ((lt % 1.4) / .5); if (sw < 1) { ctx.rotate(-.4); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(-pw + sw * pw * 2, -ph * 2, ph * .35, ph * 4); }
  ctx.restore();
  ctx.setLineDash([9 * S, 7 * S]); rrect(ctx, -pw / 2 + 12 * S, -ph / 2 + 12 * S, pw - 24 * S, ph - 24 * S, ph * .22); ctx.lineWidth = 2.4 * S; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.stroke(); ctx.setLineDash([]);
  _ui_text(ctx, label, 0, 0, fs, { fill: '#FFFFFF', sw: fs * .16, font: TITLE, shadow: true });
  for (let i = 0; i < nStar; i++) {
    const ps = pop(lt, .14 + i * 2 / 30, .2); if (ps <= 0) continue;
    const sx = (i - (nStar - 1) / 2) * fs * .62, sy = -ph / 2 - fs * .2;
    ctx.save(); ctx.translate(sx, sy); ctx.scale(ps, ps); _ui_icon(ctx, 'star', 0, 0, fs * .3); ctx.restore();
  }
  if (o.sub) { const sv = clamp((lt - .2) / .15); if (sv > 0) { ctx.globalAlpha *= sv; _ui_text(ctx, o.sub, 0, ph * .5 + fs * .45, fs * .52, { fill: '#FFFFFF', sw: fs * .12, font: TITLE }); } }
  ctx.restore();
};
// UI.alarm(ctx, lt, {text 'WARNING', col '#FF2A3A', rate 2 (Hz), k 1, strip true, y, out})
//   danger alarm: red edge glow that pulses at rate Hz, plus a hazard-striped banner sliding in at the top (0.18 s).
UI.alarm = function (ctx, lt, o = {}) {
  _ui_scr(ctx);
  if (lt < 0) return; let a = o.k ?? 1;
  if (o.out != null && lt >= o.out) { a *= 1 - clamp((lt - o.out) / .2); if (a <= 0) return; }
  const col = o.col || '#FF2A3A', p = Math.pow(.5 + .5 * Math.sin(lt * TAU * (o.rate ?? 2) - Math.PI / 2), 2) * a;
  ctx.save();
  const g = ctx.createRadialGradient(CX, CY, Math.min(W, H) * .35, CX, CY, Math.max(W, H) * .72); g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, .55 * p + .12 * a));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (o.strip !== false) {
    const S = _ui_S, bh = 74 * S, y = (o.y ?? H * .135) - (1 - easeOut(clamp(lt / .18))) * (bh * 3);
    ctx.save(); ctx.translate(CX, y); ctx.rotate(-.03);
    rrect(ctx, -W * .46, -bh / 2, W * .92, bh, 12 * S); ctx.fillStyle = '#1B1420'; ctx.fill();
    ctx.save(); rrect(ctx, -W * .46, -bh / 2, W * .92, bh, 12 * S); ctx.clip();
    ctx.fillStyle = '#FFC93C'; for (let x = -W * .6 + (lt * 120 * S) % (60 * S); x < W * .6; x += 60 * S) { ctx.beginPath(); ctx.moveTo(x, -bh / 2); ctx.lineTo(x + 30 * S, -bh / 2); ctx.lineTo(x + 10 * S, bh / 2); ctx.lineTo(x - 20 * S, bh / 2); ctx.closePath(); ctx.fill(); }
    rrect(ctx, -W * .3, -bh * .36, W * .6, bh * .72, 10 * S); ctx.fillStyle = mixc('#1B1420', col, .25 + .5 * p); ctx.fill();
    ctx.restore();
    rrect(ctx, -W * .46, -bh / 2, W * .92, bh, 12 * S); ctx.lineWidth = 5 * S; ctx.strokeStyle = INK; ctx.stroke();
    _ui_text(ctx, o.text || 'WARNING', 0, 0, bh * .58, { fill: '#FFFFFF', sw: bh * .1, font: TITLE });
    ctx.restore();
  }
  ctx.restore();
};
