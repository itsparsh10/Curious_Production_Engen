// =====================================================================================
//  Patch Studio engine v2 · core
//  Everything in the engine is a pure function of time t (seconds). No state between frames,
//  so any frame can be rendered alone and shots render in parallel.
//  Load order (index.html): episode.js, words.js, amp.js, core.js, ../cast.js, motion.js, cam.js,
//  light.js, sets.js, fx.js, ui.js, shots.js, comp.js
// =====================================================================================
const EP = Object.assign({ format: 'short', fps: 30 }, typeof EPISODE !== 'undefined' ? EPISODE : {});
if (typeof SPEAKERS !== 'undefined') EP.speakers = Object.assign({}, SPEAKERS, EP.speakers || {});   // from align.py (script.json "who")
const FORMAT = EP.format;                                   // 'short' 9:16 | 'long' 16:9
const W = FORMAT === 'long' ? 1920 : 1080, H = FORMAT === 'long' ? 1080 : 1920, FPS = EP.fps || 30;
const U = Math.min(W, H) / 1080;                            // 1 at both 1080x1920 and 1920x1080
const CX = W / 2, CY = H / 2;
const FLOOR = FORMAT === 'long' ? H * .86 : H * .82;       // default world floor line for sets
const S0 = 150 * U;                                         // default character scale (adult head width)
const INK = '#2A1F24';                                      // warm near-black outline (cast + sets + UI)
const INK2 = '#4B3A45';
const FONT = 'Montserrat', TITLE = 'Lilita One', UIF = 'Fredoka', LUCKY = 'Luckiest Guy';
const TAU = Math.PI * 2;

// ---------- math + easing ----------
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, v) => clamp((v - a) / (b - a));
const smooth = t => t * t * (3 - 2 * t);
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeIn = t => t * t * t;
const easeOut5 = t => 1 - Math.pow(1 - t, 5);
const linear = t => t;
const backOut = (t, s = 2.2) => { const c3 = s + 1; return 1 + c3 * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };
const backIn = (t, s = 1.7) => (s + 1) * t * t * t - s * t * t;
const elastic = t => t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * TAU / 3) + 1;
const bounce = t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; };
const EASE = { ease, easeOut, easeIn, easeOut5, linear, smooth, backOut, backIn, elastic, bounce };
const pingpong = (t, p = 1) => { const k = (t / p) % 2; return k < 1 ? k : 2 - k; };
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

// keyframes: kf(t, [[t0, v0], [t1, v1, easeFn?], ...]); values may be numbers, arrays or flat objects
function kf(t, keys, fn = ease) {
  if (!keys.length) return 0;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) {
      const e = (typeof keys[i + 1][2] === 'string' ? EASE[keys[i + 1][2]] : keys[i + 1][2] || fn)(inv(t0, t1, t));
      return mixv(v0, v1, e);
    }
  }
  return keys[keys.length - 1][1];
}
function mixv(a, b, e) {
  if (typeof a === 'number') return lerp(a, b, e);
  if (Array.isArray(a)) return a.map((x, j) => lerp(x, b[j], e));
  if (a && typeof a === 'object') { const o = {}; for (const k in a) o[k] = typeof a[k] === 'number' && typeof b[k] === 'number' ? lerp(a[k], b[k], e) : (e < .5 ? a[k] : b[k]); for (const k in b) if (!(k in o)) o[k] = b[k]; return o; }
  return e < .5 ? a : b;
}
// pop-in scale: 0 before t0, overshoot, settle to 1
const pop = (t, t0, d = .28) => t < t0 ? 0 : backOut(clamp((t - t0) / d));
// 0 -> 1 -> 0 envelope: rises over a, holds, falls over r
const envl = (t, t0, t1, a = .15, r = .15) => Math.min(inv(t0, t0 + a, t), 1 - inv(t1 - r, t1, t));

// ---------- deterministic randomness + noise ----------
function rng(seed) { let s = (Math.floor(seed * 2654435761) >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
const hash1 = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// smooth 1D value noise in [-1, 1]
function noise1(x, seed = 0) { const i = Math.floor(x), f = x - i, a = hash1(i + seed * 57), b = hash1(i + 1 + seed * 57); return (lerp(a, b, smooth(f)) - .5) * 2; }
const fbm1 = (x, seed = 0) => noise1(x, seed) * .6 + noise1(x * 2.1, seed + 3) * .3 + noise1(x * 4.3, seed + 7) * .1;

// ---------- springs: secondary motion as a pure function of time ----------
// Response of a damped spring to a keyframed target, by convolution over the recent past.
// spring(t, x => target(x), {f: Hz, z: damping}) returns the lagging, overshooting value.
function spring(t, target, o = {}) {
  const f = o.f ?? 3, z = o.z ?? .35, win = o.win ?? 1.2, dt = 1 / 60;
  const w0 = TAU * f, wd = w0 * Math.sqrt(Math.max(1e-4, 1 - z * z));
  // impulse response of x'' + 2 z w0 x' + w0^2 x = w0^2 u
  let acc = 0, norm = 0;
  for (let s = 0; s < win; s += dt) {
    const h = Math.exp(-z * w0 * s) * Math.sin(wd * s) * w0 * w0 / wd;
    acc += h * target(t - s) * dt; norm += h * dt;
  }
  return norm ? acc / norm : target(t);
}
// overshoot-and-settle after an event at t0 (amplitude 1 at t0, decays): for jiggles and recoils
const jiggle = (t, t0, f = 4, z = .25) => t < t0 ? 0 : Math.exp(-z * TAU * f * (t - t0)) * Math.cos(TAU * f * (t - t0));

// ---------- colour ----------
function hex2rgb(h) {
  if (h.startsWith('rgb')) return h.match(/[\d.]+/g).slice(0, 3).map(Number);
  h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
const rgb2hex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
function mixc(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); }
const darken = (h, k = .2) => mixc(h, '#1A1020', k);
const lighten = (h, k = .2) => mixc(h, '#FFFFFF', k);
function rgba(h, a) { const [r, g, b] = hex2rgb(h); return `rgba(${r},${g},${b},${a})`; }
// old engine name kept: shade(h, k) with k < 0 darker, k > 0 lighter
const shade = (h, k) => k < 0 ? darken(h, -k) : lighten(h, k);

// ---------- palette (cast colours come from cast.js; these are set + UI colours) ----------
const PAL = {
  ink: INK, cream: '#FFF8EC', white: '#FFFFFF', paper: '#FFF3DD',
  sky: '#8FD3FF', skyTop: '#5DB8F5', grass: '#6BD36B', grassD: '#3FAE53', dirt: '#C98B52',
  wood: '#C88A56', woodD: '#9A6238', wallWarm: '#FBE3C2', wallMint: '#BFEBD9', wallBlue: '#BFD9F5', wallPink: '#F8D3DF',
  sofa: '#8C6BE6', rug: '#F2A65A', tile: '#F4F1EA', steel: '#C9D2DE',
  cobalt: '#2F6BFF', sun: '#FFC62E', coral: '#FF5E7E', kelly: '#22C46E', tang: '#FF8A1F', grape: '#8B4DFF',
  lilac: '#B794FF', teal: '#14B8A6', mint: '#3EE0B4', magenta: '#FF3DA5', berry: '#FF3B5C', aqua: '#2ED3E6',
  night: '#27295C', nightD: '#15163A', lava: '#FF6A1F', gold: '#FFC93C', robux: '#2EE38B',
};

// ---------- drawing primitives ----------
function pathPts(ctx, pts, close = true) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); if (close) ctx.closePath(); }
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2))); }
function fillStroke(ctx, fill, lw = 5 * U, stroke = INK) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw > 0) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
}
function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(.01, r), 0, TAU); }
function ellipse(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(.01, Math.abs(rx)), Math.max(.01, Math.abs(ry)), rot, 0, TAU); }
function seg(ctx, x1, y1, x2, y2, lw, col = INK) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.stroke(); }
// flat cartoon panel with soft top light and ink outline (the competitor's set style)
function panel(ctx, x, y, w, h, col, o = {}) {
  const r = o.r ?? Math.min(w, h) * .08, lw = o.lw ?? 5 * U;
  rrect(ctx, x, y, w, h, r);
  if (o.flat) ctx.fillStyle = col;
  else { const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, lighten(col, o.hi ?? .08)); g.addColorStop(1, darken(col, o.lo ?? .08)); ctx.fillStyle = g; }
  ctx.fill();
  if (o.gloss) { ctx.save(); rrect(ctx, x, y, w, h, r); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.28)'; rrect(ctx, x + w * .07, y + h * .07, w * .42, Math.max(3, h * .06), 99); ctx.fill(); ctx.restore(); }
  if (lw) { rrect(ctx, x, y, w, h, r); ctx.lineWidth = lw; ctx.strokeStyle = o.ink || INK; ctx.lineJoin = 'round'; ctx.stroke(); }
}
function text(ctx, str, x, y, size, fill = '#fff', stroke = INK, sw = 0, font = FONT, weight = 800, align = 'center') {
  ctx.font = `${weight} ${size}px "${font}"`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (sw) { ctx.lineWidth = sw; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
  ctx.fillStyle = fill; ctx.fillText(str, x, y);
}
const fmt = n => Math.round(n).toLocaleString('en-US');
const countUp = (t, t0, t1, a, b, fn = easeOut) => lerp(a, b, fn(inv(t0, t1, t)));

// ---------- offscreen layers (depth blur, tint, masks) ----------
// layer(ctx, {blur, alpha, tint, comp}, lc => { ...draw... })  draws into a pooled full-frame buffer
const _pool = [];
let _depth = 0;
function buffer(i) {
  if (!_pool[i]) { const c = document.createElement('canvas'); c.width = W; c.height = H; _pool[i] = c; }
  return _pool[i];
}
function layer(ctx, o, fn) {
  const d = _depth++;
  const L = buffer(d), lc = L.getContext('2d');
  lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalAlpha = 1; lc.filter = 'none'; lc.globalCompositeOperation = 'source-over'; lc.clearRect(0, 0, W, H);
  lc.save(); fn(lc); lc.restore();
  if (o.tint) { lc.save(); lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalCompositeOperation = 'source-atop'; lc.fillStyle = o.tint; lc.fillRect(0, 0, W, H); lc.restore(); }
  if (o.post) o.post(lc, L);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = o.alpha ?? 1;
  if (o.comp) ctx.globalCompositeOperation = o.comp;
  if (o.blur) ctx.filter = `blur(${o.blur}px)`;
  ctx.drawImage(L, 0, 0); ctx.restore();
  _depth--;
  return L;
}
// screen-space drawing (UI, captions): resets the transform
const SCREEN = ctx => ctx.setTransform(1, 0, 0, 1, 0, 0);

// ---------- word timing (shots are timed against the voice) ----------
const _WORDS = typeof WORDS !== 'undefined' ? WORDS : [];
const _AMP = typeof AMP !== 'undefined' ? AMP : [];
const _norm = w => w.toLowerCase().replace(/[^a-z0-9]/g, '');
function at(word, n = 1, which = 's') {
  const k = _norm(word); let c = 0;
  for (const w of _WORDS) if (_norm(w.w) === k && ++c === n) return w[which];
  throw new Error(`word not in script: ${word} #${n}`);
}
const LINE = (i, which = 's') => { const ws = _WORDS.filter(w => w.line === i); if (!ws.length) throw new Error('no line ' + i); return which === 's' ? ws[0].s : ws[ws.length - 1].e; };
const ampAt = t => { const i = Math.round(t * FPS); return _AMP[clamp(i, 0, _AMP.length - 1)] || 0; };
// the word being spoken at t (or null): for lip sync accents and caption colour
const wordAt = t => _WORDS.find(w => t >= w.s && t < w.e) || null;
