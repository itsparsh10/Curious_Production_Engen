// =====================================================================================
//  Patch Studio engine v2 · LIGHT: colour grades and light passes
//  A shot draws the world (set + characters), then calls LIGHT, then draws UI. Most functions
//  are post-process passes over what is already drawn (composite modes, gradients, small
//  offscreen buffers). Nothing here keeps state between frames: same arguments, same pixels.
//
//  Coordinates: full-frame passes (grade, vignette, backdrop, lightning, colorPulse) work in
//  screen space. Positioned lights (pool, spot, godRays, screenGlow, contact, castShadow, rim,
//  halo, reflect) draw in the ctx's CURRENT transform: call applyCam(ctx, cam, 1) first to place
//  them in the world, or SCREEN(ctx) for screen px.
//
//  Measured from the reference videos (.work/study/light_ref, 40 frames, median 12x12 px patches):
//    night   walls #343680 #383E98 #434B9E #20265A (hue ~235, luma 42-82), floors/rugs #3D3056 #523E98,
//            shadows #261C3D #281B38 #29244F, frame luma 89-112 (S4 112, S5 89, S3 98), warm -18..-32.
//            Characters stay bright: faces luma 153-223 (#A08FBB #B3AFA7 #E0DFDC), red shirts keep
//            their hue at luma ~100 (#D83936 #B44848 #A74F3C), brown hair stays brown (#664029).
//            Full-frame palette-swap night (S4): table #8A96ED, wall #7F86E3, face #A08FBB.
//    evening luma 134-148, warm +56..+61, shadows #5F3B43 #543E39, mids #BC887C #AB7F67, highs #EFD4B0 #E0B296.
//    danger  luma 78-107, warm +55..+64, shadows #3E1727 #391114 #1F0513, mids #8D4243, corners #7A0C31.
//    screen  faces lit pale: phone #D7D3CA (cyan-green), tablet #CFE1E3 (blue-white), monitor #E2DED6,
//            tablet underglow #FDDCEA on a #3C4797 wall; desk spill #3F4077 on a #20265A wall.
//    mystery walls #1E2C53, floor #2A707A (teal), neon desk #856CBA, shadows #1C1633.
//    sad     saturation drops to ~55-65 % (S3 day 5), cool, flat.   hype: sat peaks (S4 "RICH").
//  So: night = blue-violet on pastels and shadows, the saturated cast keeps its hue (a chroma key
//  protects saturated pixels), faces stay readable. For the darker S5/L5 night (navy walls, bright
//  faces) grade the set before the characters: LIGHT.backdrop(ctx, 1, { look: 'night' }).
// =====================================================================================
var LIGHT = window.LIGHT = window.LIGHT || {};

// ---------- buffers (pooled, sized to the frame; contents never survive a call) ----------
const _l_pool = [];
// cpu: a software canvas (willReadFrequently). SVG url() filters are slow and unreliable on GPU canvases in Chrome.
function _l_acq(sc = 1, cpu = false) {
  let b = _l_pool.find(b => !b.busy && b.sc === sc && b.cpu === cpu);
  if (!b) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(W * sc)); c.height = Math.max(1, Math.round(H * sc));
    b = { c, x: c.getContext('2d', { willReadFrequently: cpu }), sc, cpu, busy: false }; _l_pool.push(b);
  }
  b.busy = true;
  const x = b.x; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none';
  x.clearRect(0, 0, b.c.width, b.c.height);
  return b;
}
const _l_rel = (...bs) => { for (const b of bs) if (b) b.busy = false; };
// the chroma key, one SVG filter: d = |c - luma| per channel (matrix + abs table), alpha = 1.6 - 2.5 * (dr + dg + db).
// Low-saturation pixels (walls, skin, white, ink) -> 1, saturated cast colours -> 0.
let _l_svgOK = null;
function _l_svg() {
  if (_l_svgOK !== null) return _l_svgOK;
  try {
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
    s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.setAttribute('aria-hidden', 'true');
    s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    s.innerHTML = '<filter id="_l_kmask" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1">' +
      '<feColorMatrix type="matrix" values=".7874 -.7152 -.0722 0 .5  -.2126 .2848 -.0722 0 .5  -.2126 -.7152 .9278 0 .5  0 0 0 1 0"/>' +
      '<feComponentTransfer><feFuncR type="table" tableValues="1 0 1"/><feFuncG type="table" tableValues="1 0 1"/>' +
      '<feFuncB type="table" tableValues="1 0 1"/></feComponentTransfer>' +
      '<feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1.25 -1.25 -1.25 0 1.6"/></filter>';
    (document.body || document.documentElement).appendChild(s);
    _l_svgOK = true;
  } catch (e) { _l_svgOK = false; }
  return _l_svgOK;
}
// ---------- small drawing helpers ----------
const _l_rgba = (h, a) => { const c = hex2rgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${clamp(a)})`; };
const _l_isId = (h, id) => h.toLowerCase() === id;
function _l_fill(ctx, comp, style, a = 1) {
  if (a <= .002) return;
  ctx.save(); SCREEN(ctx); ctx.globalCompositeOperation = comp; ctx.globalAlpha = Math.min(1, a);
  ctx.fillStyle = style; ctx.fillRect(0, 0, W, H); ctx.restore();
}
// redraw the frame through a CSS filter (brightness / contrast / saturate ...)
function _l_self(ctx, filter) {
  ctx.save(); SCREEN(ctx); ctx.globalCompositeOperation = 'copy'; ctx.filter = filter; ctx.drawImage(ctx.canvas, 0, 0); ctx.restore();
}
const _l_FALL = [[0, 1], [.2, .86], [.4, .58], [.6, .3], [.8, .1], [1, 0]];    // soft, gaussian-like
// radial light at (x, y), radius r, squashed by sy and rotated, in the ctx's current transform
function _l_glow(ctx, x, y, r, col, a, comp = 'screen', sy = 1, rot = 0, fall = _l_FALL) {
  if (a <= .002 || r <= .5) return;
  ctx.save(); ctx.globalCompositeOperation = comp; ctx.globalAlpha = Math.min(1, a);
  ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(1, Math.max(.01, sy));
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r), c = hex2rgb(col);
  for (const [o, v] of fall) g.addColorStop(o, `rgba(${c[0]},${c[1]},${c[2]},${v})`);
  ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore();
}
// screen-space ellipse gradient over the whole frame (vignettes, edge haze)
function _l_frameRadial(ctx, cx, cy, stops, comp, a = 1, sc = 1) {
  ctx.save(); SCREEN(ctx); ctx.globalCompositeOperation = comp; ctx.globalAlpha = Math.min(1, a);
  const rx = W * .5 * sc, ry = H * .5 * sc;
  ctx.translate(cx, cy); ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * 1.42);
  for (const [o, c] of stops) g.addColorStop(clamp(o / 1.42), c);
  ctx.fillStyle = g; ctx.fillRect(-cx, -cy * rx / ry, W, H * rx / ry); ctx.restore();
}
// scale of the ctx transform (world px -> screen px)
const _l_scale = ctx => { const m = ctx.getTransform(); return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1; };
const _l_pt = (ctx, x, y) => { const m = ctx.getTransform(); return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; };
// screen rect [x, y, w, h] that holds a character: o.box [x, y, w, h] (world) or feet o.x, o.y + scale o.s, else the frame.
// Character passes clip all buffer work to it (a full-frame buffer op costs ~0.5-1.5 ms, a character box a fraction).
function _l_box(ctx, o, pad = 0) {
  let b = o.box;
  if (!b && o.x !== undefined && o.y !== undefined) { const s = o.s ?? S0; b = [o.x - s * 1.7, o.y - s * 4, s * 3.4, s * 4.35]; }
  if (!b) return [0, 0, W, H];
  const p = [_l_pt(ctx, b[0], b[1]), _l_pt(ctx, b[0] + b[2], b[1]), _l_pt(ctx, b[0], b[1] + b[3]), _l_pt(ctx, b[0] + b[2], b[1] + b[3])];
  const x0 = Math.max(0, Math.floor(Math.min(...p.map(q => q[0])) - pad)), y0 = Math.max(0, Math.floor(Math.min(...p.map(q => q[1])) - pad));
  const x1 = Math.min(W, Math.ceil(Math.max(...p.map(q => q[0])) + pad)), y1 = Math.min(H, Math.ceil(Math.max(...p.map(q => q[1])) + pad));
  return [x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)];
}
const _l_clip = (x, r, sc = 1) => { x.beginPath(); x.rect(r[0] * sc, r[1] * sc, r[2] * sc, r[3] * sc); x.clip(); };
// draw fn into a buffer with the ctx's transform (so world-space draw functions land where they would on ctx)
function _l_drawInto(b, ctx, fn) {
  const m = ctx.getTransform(), s = b.sc;
  b.x.setTransform(m.a * s, m.b * s, m.c * s, m.d * s, m.e * s, m.f * s);
  b.x.save(); fn(b.x); b.x.restore(); b.x.setTransform(1, 0, 0, 1, 0, 0);
}
// a soft wedge (beam) from (x, y) along angle a, half-angle sp, length len, near half-width w0
function _l_wedge(ctx, x, y, a, sp, len, w0, col, a0, a1) {
  const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, w1 = w0 + len * Math.tan(sp);
  const ex = x + ca * len, ey = y + sa * len;
  ctx.beginPath();
  ctx.moveTo(x + nx * w0, y + ny * w0); ctx.lineTo(ex + nx * w1, ey + ny * w1);
  ctx.quadraticCurveTo(ex + ca * w1 * .35, ey + sa * w1 * .35, ex - nx * w1, ey - ny * w1);
  ctx.lineTo(x - nx * w0, y - ny * w0); ctx.closePath();
  const g = ctx.createLinearGradient(x, y, ex, ey);
  g.addColorStop(0, _l_rgba(col, a0)); g.addColorStop(.55, _l_rgba(col, (a0 + a1) * .5)); g.addColorStop(1, _l_rgba(col, a1));
  ctx.fillStyle = g; ctx.fill();
}

// ---------- looks: parameter sets for one grading pipeline ----------
// Pipeline (each step skipped at identity): chroma key -> bri/con/sat filter -> gain (multiply)
// -> tint (colour blend, mostly on low-saturation pixels) -> two-colour soft-light gradient
// -> side light (screen) -> lift (screen) -> centre glow / edge haze -> vignette -> bloom.
const _l_ID = {
  bri: 1, con: 1, sat: 1, mul: '#ffffff', lift: '#000000',
  tint: '#808080', tintA: 0, tintAll: 0,                       // tintAll: share of the tint that also hits saturated pixels
  c0: '#808080', c1: '#808080', grAng: 90, grA: 0,             // soft-light gradient from c0 to c1 along grAng (deg, 90 = top->bottom)
  sideCol: '#000000', sideA: 0, sideX: .9, sideY: .45, sideR: .9, // low sun / window light (screen), frame fractions
  glowCol: '#000000', glowA: 0, glowX: .5, glowY: .45,         // centre radiance (screen)
  edgeCol: '#000000', edgeA: 0,                                // dreamy edge haze (screen)
  vig: 0, vigCol: '#24142A',                                   // vignette (multiply towards vigCol)
  bloom: 0, bloomT: .72, bloomR: 26,                           // highlight bloom: threshold 0..1, radius px at U = 1
  pulse: 0, pulseRate: 1.6,                                    // with o.t: vignette + gain pulse
};
// colour/position fields follow their alpha: when one side of a mix is off, the other side's colour is used
const _l_GROUPS = [['tintA', 'tint', 'tintAll'], ['grA', 'c0', 'c1', 'grAng'], ['sideA', 'sideCol', 'sideX', 'sideY', 'sideR'],
  ['glowA', 'glowCol', 'glowX', 'glowY'], ['edgeA', 'edgeCol'], ['vig', 'vigCol'], ['bloom', 'bloomT', 'bloomR'], ['pulse', 'pulseRate']];
// LIGHT.LOOKS: look name -> parameters (any subset of _l_ID); add your own or pass a params object to grade()
LIGHT.LOOKS = {
  // fresh, slightly cool-bright, soft haze from the sky side
  morning: { bri: 1.03, con: 1.02, sat: 1.12, mul: '#F6FAFF', lift: '#06101C',
    c0: '#DCEBFF', c1: '#808080', grAng: 90, grA: .22, vig: .06, vigCol: '#3A4A6A' },
  // neutral warm daylight: the default, near identity
  afternoon: { mul: '#FFFAF2', vig: .08, vigCol: '#4A3040' },
  // golden low sun from the right, warm highlights, purple shadows (S5 00:02.6, L6 sunset)
  evening: { bri: .9, con: 1.08, sat: 1.08, mul: '#FFDDBE', lift: '#160818', tint: '#FF9550', tintA: .3, tintAll: .2,
    c0: '#B05AB8', c1: '#FFB060', grAng: 30, grA: .55, sideCol: '#FF9A40', sideA: .14, sideX: .95, sideY: .45, sideR: .9,
    vig: .32, vigCol: '#3A1236' },
  // blue-violet night, the cast keeps its colour (S4 00:41.9, S5 00:03.6, S3 shots 3-5)
  night: { con: 1.06, sat: 1.08, mul: '#A8A6B5', lift: '#0C0A18', tint: '#5D63B8', tintA: .62, tintAll: .08,
    c0: '#5E6078', c1: '#8A8A96', grAng: 90, grA: .3, vig: .42, vigCol: '#14102A' },
  // emotional warm glow with soft bloom (S5 doorway glow, L2 lamplit bedroom)
  warm: { bri: 1.02, sat: 1.06, mul: '#FFF0DE', lift: '#140804', tint: '#FFA860', tintA: .2, tintAll: .06,
    c0: '#FFD08A', c1: '#FF9A7A', grAng: 90, grA: .25, glowCol: '#FFC27A', glowA: .1, vig: .22, vigCol: '#5A2A20',
    bloom: .22, bloomT: .7, bloomR: 34 },
  // red, dark, high contrast; pulses with o.t (S4 00:54.0 red vignette, S8 red eyes, L2 red giant)
  danger: { bri: .7, con: 1.28, sat: 1.05, mul: '#F0A0A0', lift: '#120006', tint: '#B0182E', tintA: .45, tintAll: .18,
    c0: '#2A0410', c1: '#E8603A', grAng: 90, grA: .55, vig: .8, vigCol: '#4A0616',
    pulse: .2, pulseRate: 1.6 },
  // desaturated and cool, flat (S3 day 5)
  sad: { bri: .94, con: .92, sat: .8, mul: '#EAEEF6', lift: '#121A2E', tint: '#7088B4', tintA: .08, tintAll: 1,
    c0: '#A8B8D8', c1: '#707890', grAng: 90, grA: .3, vig: .34, vigCol: '#1A2238' },
  // dark teal / purple (S7 dark corner, L3 night yard)
  mystery: { bri: .8, con: 1.08, sat: 1.02, mul: '#A8A0C0', lift: '#0C0E22', tint: '#5A3E9A', tintA: .5, tintAll: .1,
    c0: '#7A4EC0', c1: '#139A96', grAng: 90, grA: .65, vig: .58, vigCol: '#08081C' },
  // punchy, saturated, bright (S4 "RICH", S8 sunburst)
  hype: { bri: 1.03, con: 1.12, sat: 1.32, mul: '#FFF8EC', glowCol: '#FFE7A8', glowA: .1, vig: .16, vigCol: '#401830',
    bloom: .18, bloomT: .78 },
  // ----- emotion presets (LIGHT.emotion) -----
  'emo:happy': { bri: 1.03, sat: 1.16, mul: '#FFF6E6', tint: '#FFC070', tintA: .12, glowCol: '#FFE4A0', glowA: .16,
    vig: .12, vigCol: '#5A3020', bloom: .2, bloomT: .76 },
  'emo:sad': { bri: .9, con: .9, sat: .5, mul: '#DCE4F2', lift: '#121A30', tint: '#6A82B0', tintA: .16, tintAll: 1,
    c0: '#8C9CC0', c1: '#707890', grAng: 90, grA: .35, vig: .5, vigCol: '#141C34' },
  'emo:scared': { bri: .8, con: 1.14, sat: .82, mul: '#9AA0C4', lift: '#0A0A20', tint: '#3A4A9A', tintA: .5, tintAll: .25,
    c0: '#3A3A80', c1: '#5A5A7A', grAng: 90, grA: .4, vig: .72, vigCol: '#04040E', pulse: .12, pulseRate: 1.2 },
  'emo:angry': { bri: .9, con: 1.16, sat: 1.12, mul: '#FFB4A6', lift: '#200206', tint: '#D8303A', tintA: .38, tintAll: .25,
    c0: '#6A0A14', c1: '#FF6A3A', grAng: 90, grA: .35, vig: .55, vigCol: '#5A0A10', pulse: .18, pulseRate: 2.2 },
  'emo:love': { bri: 1.04, sat: 1.08, mul: '#FFF0F4', tint: '#FF8FC0', tintA: .24, tintAll: .04, glowCol: '#FFB0D8', glowA: .12,
    edgeCol: '#FF8CC4', edgeA: .45, bloom: .3, bloomT: .7, bloomR: 34 },
  'emo:shock': { bri: 1.04, con: 1.24, sat: .74, mul: '#EEF2FF', tint: '#C8D4FF', tintA: .2, tintAll: .5,
    glowCol: '#FFFFFF', glowA: .12, vig: .5, vigCol: '#101028' },
  'emo:triumph': { bri: 1.04, con: 1.1, sat: 1.28, mul: '#FFF2D8', tint: '#FFC040', tintA: .14, glowCol: '#FFD54A', glowA: .26,
    glowY: .4, vig: .15, vigCol: '#5A3010', bloom: .32, bloomT: .72 },
};
// LIGHT.look(name | params) -> full parameter set (identity defaults filled in)
LIGHT.look = look => Object.assign({}, _l_ID, typeof look === 'string' ? (LIGHT.LOOKS[look] || (console.warn('LIGHT: unknown look ' + look), {})) : (look || {}));
// mix two full parameter sets
function _l_mix(A, B, k) {
  const R = {};
  for (const key in _l_ID) { const a = A[key], b = B[key]; R[key] = typeof a === 'number' ? lerp(a, b, k) : mixc(a, b, k); }
  for (const [al, ...fs] of _l_GROUPS) {
    const ea = A[al] > .002, eb = B[al] > .002;
    if (ea !== eb) for (const f of fs) R[f] = ea ? A[f] : B[f];
  }
  return R;
}
// chroma key at half size: alpha high on low-saturation pixels (walls, skin, white), low on saturated cast colours
function _l_key(ctx, col, floor) {
  _l_svg();
  const g = _l_acq(.5), a = _l_acq(.5, true), w = a.c.width, h = a.c.height;
  g.x.drawImage(ctx.canvas, 0, 0, w, h);                       // downscale on the GPU, then one small readback
  a.x.filter = 'url(#_l_kmask)'; a.x.drawImage(g.c, 0, 0); a.x.filter = 'none';
  _l_rel(g);
  a.x.globalCompositeOperation = 'source-in'; a.x.fillStyle = col; a.x.fillRect(0, 0, w, h);
  if (floor > .002) { a.x.globalCompositeOperation = 'destination-over'; a.x.globalAlpha = Math.min(1, floor); a.x.fillRect(0, 0, w, h); }
  a.x.globalCompositeOperation = 'source-over'; a.x.globalAlpha = 1;
  return a;
}
// bloom: threshold + blur at quarter size, screened back
function _l_bloom(ctx, a, T, R) {
  if (a <= .002) return;
  const q = _l_acq(.25), c = 2 / (1 - T) - 1, b = (1 / (1 - T)) / c;
  q.x.filter = `brightness(${b.toFixed(4)}) contrast(${c.toFixed(4)}) blur(${Math.max(1, R * U / 4).toFixed(2)}px)`;
  q.x.drawImage(ctx.canvas, 0, 0, q.c.width, q.c.height); q.x.filter = 'none';
  ctx.save(); SCREEN(ctx); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(q.c, 0, 0, W, H); ctx.restore();
  _l_rel(q);
}
// run one parameter set over the frame
function _l_run(ctx, P, o = {}) {
  const pz = (P.pulse > .002 && o.t !== undefined) ? Math.sin(o.t * TAU * P.pulseRate) * P.pulse : 0;
  let key = null;
  if (P.tintA > .004 && P.tintAll < .995 && _l_svg()) key = _l_key(ctx, P.tint, P.tintAll);
  const f = [];
  if (P.bri > 1.003) f.push(`brightness(${P.bri.toFixed(4)})`);              // darkening is folded into the gain below
  if (Math.abs(P.con - 1) > .003) f.push(`contrast(${P.con.toFixed(4)})`);
  if (Math.abs(P.sat - 1) > .003) f.push(`saturate(${P.sat.toFixed(4)})`);
  if (f.length) _l_self(ctx, f.join(' '));
  let mul = pz ? mixc(P.mul, pz > 0 ? darken(P.mul, .5) : '#ffffff', Math.abs(pz) * .6) : P.mul;
  if (P.bri < .997) mul = mixc('#000000', mul, P.bri);
  if (!_l_isId(mul, '#ffffff')) _l_fill(ctx, 'multiply', mul);
  if (P.tintA > .004) {
    if (key) { ctx.save(); SCREEN(ctx); ctx.globalCompositeOperation = 'color'; ctx.globalAlpha = Math.min(1, P.tintA); ctx.drawImage(key.c, 0, 0, W, H); ctx.restore(); }
    else _l_fill(ctx, 'color', P.tint, P.tintA * (P.tintAll < .995 ? .55 : 1));
  }
  _l_rel(key);
  if (P.grA > .004) {
    const a = P.grAng * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), hl = Math.abs(dx) * W / 2 + Math.abs(dy) * H / 2;
    const g = ctx.createLinearGradient(CX - dx * hl, CY - dy * hl, CX + dx * hl, CY + dy * hl);
    g.addColorStop(0, P.c0); g.addColorStop(1, P.c1);
    _l_fill(ctx, 'soft-light', g, P.grA);
  }
  if (P.sideA > .004) { ctx.save(); SCREEN(ctx); _l_glow(ctx, P.sideX * W, P.sideY * H, P.sideR * Math.max(W, H), P.sideCol, P.sideA, 'screen'); ctx.restore(); }
  if (!_l_isId(P.lift, '#000000')) _l_fill(ctx, 'screen', P.lift);
  if (P.glowA > .004) { ctx.save(); SCREEN(ctx); _l_glow(ctx, P.glowX * W, P.glowY * H, .62 * Math.max(W, H), P.glowCol, P.glowA, 'screen'); ctx.restore(); }
  if (P.edgeA > .004) _l_frameRadial(ctx, CX, CY, [[.45, _l_rgba(P.edgeCol, 0)], [.9, _l_rgba(P.edgeCol, .45)], [1.42, _l_rgba(P.edgeCol, 1)]], 'screen', P.edgeA);
  if (P.vig > .004) LIGHT.vignette(ctx, clamp(P.vig * (1 + pz * 1.4), 0, 1), P.vigCol);
  if (P.bloom > .004) _l_bloom(ctx, P.bloom, P.bloomT, P.bloomR);
}

// LIGHT.grade(ctx, look, k = 1, o = {t}) full-frame look: 'morning' 'afternoon' 'evening' 'night' 'warm' 'danger'
//   'sad' 'mystery' 'hype' (or a params object, see LIGHT.LOOKS). k 0 = untouched .. 1 = full. o.t makes 'danger' pulse.
LIGHT.grade = (ctx, look, k = 1, o = {}) => {
  if (k <= .002) return;
  _l_run(ctx, _l_mix(_l_ID, LIGHT.look(look), clamp(k)), o);
};
// LIGHT.gradeMix(ctx, lookA, lookB, k, o = {t}) transition between two looks across a shot (k 0 = A .. 1 = B)
LIGHT.gradeMix = (ctx, lookA, lookB, k, o = {}) => _l_run(ctx, _l_mix(LIGHT.look(lookA), LIGHT.look(lookB), clamp(k)), o);
// LIGHT.dayCycle(ctx, k, o = {}) one continuous morning (0) -> afternoon (.33) -> evening (.67) -> night (1) ramp
LIGHT.dayCycle = (ctx, k, o = {}) => {
  const seq = ['morning', 'afternoon', 'evening', 'night'], x = clamp(k) * 3, i = Math.min(2, Math.floor(x));
  LIGHT.gradeMix(ctx, seq[i], seq[i + 1], smooth(x - i), o);
};
// LIGHT.emotion(ctx, mood, k = 1, o = {t}) grade + vignette + glow preset: 'happy' 'sad' 'scared' 'angry' 'love' 'shock' 'triumph'
LIGHT.emotion = (ctx, mood, k = 1, o = {}) => LIGHT.grade(ctx, 'emo:' + mood, k, o);

// LIGHT.vignette(ctx, k = .4, col = '#24142A', o = {cx, cy, inner = .5, mode = 'multiply'}) darkens the frame edges towards col
LIGHT.vignette = (ctx, k = .4, col = '#24142A', o = {}) => {
  if (k <= .002) return;
  const inner = o.inner ?? .5, c = t => mixc('#ffffff', col, clamp(k) * t);
  const stops = [[0, '#ffffff'], [inner, '#ffffff']];
  for (const s of [.25, .5, .75, 1]) stops.push([inner + (1.42 - inner) * s, c(s * s * (1.5 - .5 * s))]);
  _l_frameRadial(ctx, o.cx ?? CX, o.cy ?? CY, stops, o.mode || 'multiply', 1);
};

// LIGHT.backdrop(ctx, k = 1, o = {dim .3, desat .4, blur 5, look, lookK 1, vig}) treats everything drawn so far as background:
//   dims, desaturates and blurs it (and optionally grades it with o.look) so characters drawn after it pop
LIGHT.backdrop = (ctx, k = 1, o = {}) => {
  if (k <= .002) return;
  const dim = (o.dim ?? .3) * k, des = (o.desat ?? .4) * k, bl = (o.blur ?? 5) * U * k;
  const f = `brightness(${(1 - dim).toFixed(4)}) saturate(${(1 - des).toFixed(4)})`;
  if (bl > .6) {
    const sc = bl > 10 * U ? .25 : .5, h = _l_acq(sc);
    h.x.filter = `${f} blur(${(bl * sc).toFixed(2)}px)`; h.x.drawImage(ctx.canvas, 0, 0, h.c.width, h.c.height);
    ctx.save(); SCREEN(ctx); ctx.globalCompositeOperation = 'copy'; ctx.drawImage(h.c, 0, 0, W, H); ctx.restore();
    _l_rel(h);
  } else _l_self(ctx, f);
  if (o.look) LIGHT.grade(ctx, o.look, (o.lookK ?? 1) * k, o);
  if (o.vig) LIGHT.vignette(ctx, o.vig * k, o.vigCol);
};

// ---------- light sources ----------
// LIGHT.flicker(t, o = {kind 'lamp'|'candle'|'fire'|'tv'|'neon'|'alarm', rate, depth = 1, seed}) -> brightness multiplier around 1
LIGHT.flicker = (t, o = {}) => {
  const seed = o.seed ?? 1, d = o.depth ?? 1, r = o.rate;
  let v;
  switch (o.kind || 'lamp') {
    case 'candle': v = 1 + .09 * fbm1(t * (r ?? 4), seed) + .04 * noise1(t * 17, seed + 2); break;
    case 'fire': v = 1 + .17 * fbm1(t * (r ?? 6), seed) + .07 * noise1(t * 23, seed + 5); break;
    case 'tv': { const s = t * (r ?? 1.3) + hash1(seed) * 5, c = Math.floor(s); // scene cuts + small ripple
      v = .86 + .26 * hash1(c * 7.31 + seed) + .05 * noise1(t * 13, seed + 3) - .06 * Math.exp(-(s - c) * 18); break; }
    case 'neon': { const s = Math.floor(t * 14); v = (hash1(s * 1.7 + seed * 31) > .93 ? .35 : 1) * (1 + .025 * noise1(t * 40, seed)); break; }
    case 'alarm': v = .25 + .75 * Math.pow(.5 + .5 * Math.sin(t * TAU * (r ?? 1.5)), 2); break;
    default: v = 1 + .035 * fbm1(t * (r ?? 2.5), seed);
  }
  return 1 + (v - 1) * d;
};
// LIGHT.pool(ctx, x, y, r, col = '#FFE3A6', k = 1, o = {sy 1, rot 0, core true}) light pool from a lamp, window patch or spotlight
//   (use sy ~.3 for a pool lying on the floor)
LIGHT.pool = (ctx, x, y, r, col = '#FFE3A6', k = 1, o = {}) => {
  if (k <= .002) return;
  const sy = o.sy ?? 1, rot = o.rot || 0;
  _l_glow(ctx, x, y, r, col, .5 * k, 'screen', sy, rot);
  _l_glow(ctx, x, y, r * .8, col, .5 * k, 'soft-light', sy, rot);
  if (o.core !== false) _l_glow(ctx, x, y, r * .38, lighten(col, .45), .22 * k, 'lighter', sy, rot);
};
// soft beams drawn at quarter size and screened back (spot, godRays)
function _l_beams(ctx, fn, a = 1) {
  const q = _l_acq(.25);
  _l_drawInto(q, ctx, fn);
  ctx.save(); SCREEN(ctx); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = Math.min(1, a);
  ctx.filter = `blur(${(3 * U).toFixed(2)}px)`; ctx.drawImage(q.c, 0, 0, W, H); ctx.restore();
  _l_rel(q);
}
// LIGHT.spot(ctx, x, y, angle = PI/2, spread = .3, len = .75 H, col = '#FFF3D0', k = 1, o = {top 14, dark .45, darkCol '#0A0818',
//   haze .55, pool true, poolSy .26, source true}) theatre spotlight from (x, y) along angle (rad, PI/2 = straight down),
//   half-angle spread: a soft beam, a pool where it lands, and (o.dark) the rest of the frame darkened so the cone reads.
//   With several spots give o.dark to the first one only.
LIGHT.spot = (ctx, x, y, angle = Math.PI / 2, spread = .3, len = H * .75, col = '#FFF3D0', k = 1, o = {}) => {
  if (k <= .002) return;
  const top = o.top ?? 14 * U, ex = x + Math.cos(angle) * len, ey = y + Math.sin(angle) * len, pr = top + len * Math.tan(spread);
  const sq = o.poolSy ?? .26, dark = (o.dark ?? .45) * k;
  if (dark > .002) {
    const q = _l_acq(.25);
    q.x.fillStyle = o.darkCol || '#0A0818'; q.x.fillRect(0, 0, q.c.width, q.c.height);
    _l_drawInto(q, ctx, c => {
      c.globalCompositeOperation = 'destination-out';
      _l_wedge(c, x, y, angle, spread * 1.1, len, top * 1.5, '#000000', 1, 1);
      c.translate(ex, ey); c.scale(1, sq); circle(c, 0, 0, pr * 1.25); c.fillStyle = '#000'; c.fill();
    });
    ctx.save(); SCREEN(ctx); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = clamp(dark);
    ctx.filter = `blur(${(10 * U).toFixed(1)}px)`; ctx.drawImage(q.c, 0, 0, W, H); ctx.restore();
    _l_rel(q);
  }
  _l_beams(ctx, q => {
    q.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) _l_wedge(q, x, y, angle, spread * (1 - i * .2), len, top * (1 - i * .15), col, .16, .03);
  }, k * (o.haze ?? .55) / .55);
  if (o.pool !== false) LIGHT.pool(ctx, ex, ey, pr * 1.1, col, .95 * k, { sy: sq });
  if (o.source !== false) _l_glow(ctx, x, y, top * 4, col, .8 * k, 'lighter');
};
// LIGHT.godRays(ctx, x, y, t, o = {angle, spread .5, n 7, len, col '#FFF4D8', k .55, width .06, seed 3, source true})
//   window / sky light rays fanning out from (x, y); angle = mean direction (rad), sway slowly with t
LIGHT.godRays = (ctx, x, y, t = 0, o = {}) => {
  const k = o.k ?? .55; if (k <= .002) return;
  const n = o.n ?? 7, ang = o.angle ?? Math.PI * .5 + .42, sp = o.spread ?? .5, len = o.len ?? Math.max(W, H) * 1.05;
  const col = o.col || '#FFF4D8', wid = o.width ?? .06, seed = o.seed ?? 3, R = rng(seed);
  _l_beams(ctx, q => {
    q.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const a = ang + (n > 1 ? (i / (n - 1) - .5) * 2 * sp : 0) + (R() - .5) * sp * .35 + .03 * noise1(t * .22 + i * 3.1, seed);
      const w = wid * (.45 + R() * 1.1), al = (.35 + .65 * R()) * (.7 + .3 * noise1(t * .35 + i * 1.7, seed + 1)), L = len * (.55 + .45 * R());
      _l_wedge(q, x, y, a, w, L, 4 * U, col, .9 * al, 0);
    }
  }, k);
  if (o.source !== false) _l_glow(ctx, x, y, len * .22, col, .55 * k, 'screen');
};
// LIGHT.screenGlow(ctx, x, y, w, h, col = '#9EE6FF', k = 1, t = 0, o = {dir -PI/2 | null, reach, flicker .6, kind 'tv',
//   seed, face: [fx, fy, r]}) light from a phone / TV / monitor (rect x, y, w, h) spilling onto faces and the room.
//   Use after LIGHT.grade(ctx, 'night'). dir: where the light mostly goes (up for a phone held below a face,
//   0 = to the right, null = all round). o.face puts a soft key on a face; flicker 0 / false = steady.
LIGHT.screenGlow = (ctx, x, y, w, h, col = '#9EE6FF', k = 1, t = 0, o = {}) => {
  if (k <= .002) return;
  const fl = !o.flicker && o.flicker !== undefined ? 1 : LIGHT.flicker(t, { kind: o.kind || 'tv', depth: o.flicker ?? .6, seed: o.seed ?? 2 });
  const kk = k * fl, cx = x + w / 2, cy = y + h / 2, S = Math.max(w, h), reach = o.reach ?? S * 3.2;
  const dir = o.dir === undefined ? -Math.PI / 2 : o.dir, d = dir === null ? 0 : .38;
  const gx = cx + (dir === null ? 0 : Math.cos(dir)) * reach * d, gy = cy + (dir === null ? 0 : Math.sin(dir)) * reach * d;
  // the room spill: soft and wide, pushed and stretched towards dir, then the colour of the lit zone
  _l_glow(ctx, gx, gy, reach, col, .3 * kk, 'screen', dir === null ? 1 : .7, dir || 0);
  _l_glow(ctx, gx, gy, reach * .9, col, .5 * kk, 'soft-light', dir === null ? 1 : .7, dir || 0);
  // close to the screen the light is strongest
  _l_glow(ctx, cx, cy, S * 1.5, col, .32 * kk, 'screen');
  if (o.face) { const [fx, fy, fr] = o.face; _l_glow(ctx, fx, fy, fr, lighten(col, .35), .32 * kk, 'screen'); _l_glow(ctx, fx, fy, fr, col, .4 * kk, 'soft-light'); }
  // the screen itself blooms a little
  const ar = h / Math.max(1, w);
  _l_glow(ctx, cx, cy, (ar > 1 ? h : w) * .72, lighten(col, .55), .32 * kk, 'lighter', ar > 1 ? 1 : clamp(ar * 1.5, .45, 1));
};
// LIGHT.lightning(ctx, t, t0, o = {col '#E4E8FF', dark '#2A2258', k 1, dur 1.1}) flash at t0 (with a re-strike) then darkness.
//   Returns the flash level 0..1 so FX can sync a bolt.
LIGHT.lightning = (ctx, t, t0, o = {}) => {
  const d = t - t0, dur = o.dur ?? 1.1, k = o.k ?? 1;
  if (d < 0 || d > dur) return 0;
  const f = Math.max(Math.exp(-d / .045), d > .12 ? .75 * Math.exp(-(d - .12) / .04) : 0, d > .3 ? .35 * Math.exp(-(d - .3) / .05) : 0);
  const dk = clamp(d / .06) * (1 - smooth(inv(dur * .45, dur, d))) * (1 - f);
  _l_fill(ctx, 'multiply', mixc('#ffffff', o.dark || '#2A2258', .62 * dk * k));
  _l_fill(ctx, 'screen', o.col || '#E4E8FF', .88 * f * k);
  return f * k;
};
// LIGHT.colorPulse(ctx, t, col = '#FF2A3A', rate = 1.5, k = 1) alarm / danger pulse: tinted edges and cast that beat at rate Hz
LIGHT.colorPulse = (ctx, t, col = '#FF2A3A', rate = 1.5, k = 1) => {
  const p = Math.pow(.5 - .5 * Math.cos(t * TAU * rate), 1.6) * k;
  if (p <= .002) return;
  _l_fill(ctx, 'multiply', mixc('#ffffff', lighten(col, .35), .32 * p));
  _l_frameRadial(ctx, CX, CY, [[.35, _l_rgba(col, 0)], [.9, _l_rgba(col, .5)], [1.42, _l_rgba(darken(col, .25), 1)]], 'multiply', .75 * p);
  _l_frameRadial(ctx, CX, CY, [[.5, _l_rgba(col, 0)], [1.42, _l_rgba(col, .8)]], 'screen', .35 * p);
};

// ---------- shadows ----------
// LIGHT.contact(ctx, x, y, w, k = 1, o = {col '#3B2B45', sy .2}) soft contact shadow centred on the feet point; draw before the character
LIGHT.contact = (ctx, x, y, w, k = 1, o = {}) => {
  if (k <= .002) return;
  const col = o.col || '#3B2B45', sy = o.sy ?? .2;
  _l_glow(ctx, x, y, w * .62, col, .4 * k, 'multiply', sy, 0, [[0, 1], [.45, .78], [.75, .32], [1, 0]]);
  _l_glow(ctx, x, y, w * .36, col, .45 * k, 'multiply', sy * .9, 0, [[0, 1], [.55, .65], [1, 0]]);
};
// LIGHT.castShadow(ctx, drawFn, o = {x, y (feet, world), s S0, dir .6 (-1 left .. 1 right lean), len .32 (<0 falls towards
//   the camera), alpha .34, col '#3A2E48', blur 2.5, fade .7, h (figure height, world px), box, draw false})
//   flattened, skewed silhouette shadow on the floor from the feet point. Draw before the character (or o.draw: true).
LIGHT.castShadow = (ctx, drawFn, o = {}) => {
  const A = _l_acq(1);
  try {
    const R = _l_box(ctx, o, 4);
    A.x.save(); _l_clip(A.x, R); _l_drawInto(A, ctx, drawFn);
    const sc = _l_scale(ctx), [px, py] = _l_pt(ctx, o.x ?? CX, o.y ?? FLOOR);
    const hh = (o.h ?? (o.s ?? S0) * 3.3) * sc, len = o.len ?? .32, skew = -(o.dir ?? .6) * 1.15, fade = o.fade ?? .7;
    const x = A.x; x.globalCompositeOperation = 'source-in'; x.fillStyle = o.col || '#3A2E48'; x.fillRect(R[0], R[1], R[2], R[3]);
    x.globalCompositeOperation = 'destination-in';
    const g = x.createLinearGradient(0, py, 0, py - hh); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, `rgba(0,0,0,${1 - fade})`);
    x.fillStyle = g; x.fillRect(R[0], R[1], R[2], R[3]); x.restore();
    ctx.save(); SCREEN(ctx);
    ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = o.alpha ?? .34;
    const bl = (o.blur ?? 2.5) * U * sc; if (bl > .4) ctx.filter = `blur(${bl.toFixed(2)}px)`;
    ctx.translate(px, py); ctx.transform(1, 0, skew, len, 0, 0); ctx.translate(-px, -py);
    ctx.drawImage(A.c, R[0], R[1], R[2], R[3], R[0], R[1], R[2], R[3]); ctx.restore();
  } finally { _l_rel(A); }
  if (o.draw) drawFn(ctx);
};

// ---------- character light ----------
// draw img shifted by (ox, oy) and repeat its edge rows / columns into the uncovered strip, so a figure cut by the
// frame edge does not get a false edge there
function _l_shift(x, img, ox, oy) {
  const w = img.width, h = img.height;
  x.drawImage(img, ox, oy);
  if (ox > .5) x.drawImage(img, 0, 0, 1, h, 0, oy, ox, h); else if (ox < -.5) x.drawImage(img, w - 1, 0, 1, h, w + ox, oy, -ox, h);
  if (oy > .5) x.drawImage(img, 0, 0, w, 1, ox, 0, w, oy); else if (oy < -.5) x.drawImage(img, 0, h - 1, w, 1, ox, h + oy, w, -oy);
}
// LIGHT.rim(ctx, drawFn, o = {col '#FFF0C4', dir -2.3 (rad, towards the light: 0 right, -PI/2 up), width, inset, s S0 (char
//   scale: default width .055 s, inset .03 s), k 1, x, y (feet, world: clips the work to the character, much cheaper), box})
//   draws the character with a rim light just inside the outline on the light side: brightest at the outline, fading
//   inwards (silhouette minus a copy shifted away from the light, intersected with the silhouette)
LIGHT.rim = (ctx, drawFn, o = {}) => {
  const A = _l_acq(1), B = _l_acq(1);
  try {
    const sc = _l_scale(ctx), s = o.s ?? S0, wd = (o.width ?? s * .055) * sc, ins = (o.inset ?? s * .03) * sc;
    const R = _l_box(ctx, o, ins + wd + 4), dir = o.dir ?? -2.3, lx = Math.cos(dir), ly = Math.sin(dir);
    A.x.save(); _l_clip(A.x, R); _l_drawInto(A, ctx, drawFn); A.x.restore();
    const x = B.x; x.save(); _l_clip(x, R);
    _l_shift(x, A.c, -lx * ins, -ly * ins);
    x.globalCompositeOperation = 'destination-out'; x.filter = `blur(${(wd * .3).toFixed(2)}px)`;
    _l_shift(x, A.c, -lx * (ins + wd), -ly * (ins + wd)); x.filter = 'none';
    x.globalCompositeOperation = 'destination-in'; x.drawImage(A.c, 0, 0);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = o.col || '#FFF0C4'; x.fillRect(R[0], R[1], R[2], R[3]); x.restore();
    const k = clamp(o.k ?? 1), a = A.x; a.save(); _l_clip(a, R);
    a.globalCompositeOperation = 'screen'; a.globalAlpha = k; a.drawImage(B.c, 0, 0);
    a.globalCompositeOperation = 'lighter'; a.globalAlpha = k * .2; a.drawImage(B.c, 0, 0); a.restore();
    ctx.save(); SCREEN(ctx); ctx.drawImage(A.c, R[0], R[1], R[2], R[3], R[0], R[1], R[2], R[3]); ctx.restore();
  } finally { _l_rel(A, B); }
};
// LIGHT.halo(ctx, drawFn, o = {col '#FFE07A', r 34 (blur radius, world px at U 1), spread 7, k .85, x, y, s, box, draw true})
//   soft coloured outer glow behind a character for hero separation (quarter-size buffer), then draws the character
LIGHT.halo = (ctx, drawFn, o = {}) => {
  const q = _l_acq(.25), q2 = _l_acq(.25);
  try {
    const sc = _l_scale(ctx), col = o.col || '#FFE07A', r = (o.r ?? 34) * U * sc / 4, sp = (o.spread ?? 7) * U * sc / 4;
    const R = _l_box(ctx, o, (r * 3 + sp) * 4 + 8);
    _l_drawInto(q, ctx, drawFn);
    q.x.globalCompositeOperation = 'source-in'; q.x.fillStyle = col; q.x.fillRect(0, 0, q.c.width, q.c.height);
    // dilate, then blur wide and tight
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; q2.x.drawImage(q.c, Math.cos(a) * sp, Math.sin(a) * sp); }
    q.x.globalCompositeOperation = 'copy'; q.x.filter = `blur(${Math.max(.5, r).toFixed(2)}px)`; q.x.drawImage(q2.c, 0, 0); q.x.filter = 'none';
    q2.x.globalCompositeOperation = 'copy'; q2.x.filter = `blur(${Math.max(.5, r * .3).toFixed(2)}px)`; q2.x.drawImage(q2.c, 0, 0); q2.x.filter = 'none';
    const k = clamp(o.k ?? .85), [bx, by, bw, bh] = R, Q = [bx / 4, by / 4, bw / 4, bh / 4];
    ctx.save(); SCREEN(ctx); ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = k; ctx.drawImage(q.c, ...Q, bx, by, bw, bh); ctx.drawImage(q.c, ...Q, bx, by, bw, bh);
    ctx.globalAlpha = k * .8; ctx.drawImage(q2.c, ...Q, bx, by, bw, bh); ctx.restore();
  } finally { _l_rel(q, q2); }
  if (o.draw !== false) drawFn(ctx);
};
// LIGHT.reflect(ctx, drawFn, floorY, o = {alpha .32, fade (px below the floor, world), blur 1.5, tint '#A8B4E0', tintK .2,
//   squash 1, ripple 0 (water wave amplitude px), t, x, s, box, draw false}) mirror reflection of a character / object on a
//   glossy floor or water, flipped at floorY and fading with distance. Draw before the character (or o.draw: true).
LIGHT.reflect = (ctx, drawFn, floorY, o = {}) => {
  const A = _l_acq(1), B = _l_acq(1);
  try {
    const sc = _l_scale(ctx), fy = _l_pt(ctx, 0, floorY)[1], sq = o.squash ?? 1, fade = (o.fade ?? (o.s ?? S0) * 1.9) * sc;
    const R = _l_box(ctx, o.x !== undefined ? Object.assign({ y: floorY }, o) : o, 4);
    const top = R[1], RR = [R[0], Math.max(0, Math.floor(fy)), R[2], Math.min(H, Math.ceil(Math.min(fy + fade, fy + (fy - top) * sq))) - Math.max(0, Math.floor(fy))];
    if (RR[3] < 1) return;
    A.x.save(); _l_clip(A.x, R); _l_drawInto(A, ctx, drawFn); A.x.restore();
    const x = B.x; x.save(); _l_clip(x, RR);
    x.translate(0, fy); x.scale(1, -sq); x.translate(0, -fy); x.drawImage(A.c, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'destination-in';
    const g = x.createLinearGradient(0, fy, 0, fy + fade);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.5, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(RR[0], RR[1], RR[2], RR[3]);
    if ((o.tintK ?? .2) > 0) { x.globalCompositeOperation = 'source-atop'; x.globalAlpha = o.tintK ?? .2; x.fillStyle = o.tint || '#A8B4E0'; x.fillRect(RR[0], RR[1], RR[2], RR[3]); }
    x.restore();
    ctx.save(); SCREEN(ctx); ctx.globalAlpha = clamp(o.alpha ?? .32);
    const bl = (o.blur ?? 1.5) * U * sc; if (bl > .4) ctx.filter = `blur(${bl.toFixed(2)}px)`;
    const amp = (o.ripple || 0) * U * sc;
    if (amp > 0) {
      const t = o.t || 0, sh = Math.max(2, Math.round(4 * U)), y1 = RR[1] + RR[3];
      for (let y = RR[1]; y < y1; y += sh) {
        const d = (y - fy) / Math.max(1, fade), dx = amp * (.35 + d) * Math.sin(y * .09 / U + t * 5.5) + amp * .4 * Math.sin(y * .23 / U - t * 3.1);
        ctx.drawImage(B.c, RR[0], y, RR[2], sh, RR[0] + dx, y, RR[2], sh);
      }
    } else ctx.drawImage(B.c, ...RR, ...RR);
    ctx.restore();
  } finally { _l_rel(A, B); }
  if (o.draw) drawFn(ctx);
};

// ---------- cast light under a grade (bible/09 sections 2 and 4: the cast is never tinted by a set grade) ----------
// LIGHT.CAST[look] = the mild light a look puts on characters: { tint, a (tint share, capped at .15), bri, sat,
//   rim (rim-light colour), dir (towards the light, rad: 0 right, -PI/2 up, PI/2 from below) }. SCENE grades the
//   whole frame, then lays the cast back lit only by this (lava scenes light the cast warm, never red).
LIGHT.CAST = {
  morning: { tint: '#DCEBFF', a: .05 },
  afternoon: {},
  evening: { tint: '#FF9A50', a: .12, bri: .97, rim: '#FFB070', dir: -.35 },
  night: { tint: '#6A70C8', a: .13, bri: .9, rim: '#A8B8FF', dir: -2.3 },
  warm: { tint: '#FFA860', a: .1 },
  danger: { tint: '#FF9A40', a: .12, bri: .98, rim: '#FFB347', dir: Math.PI / 2 },
  sad: { tint: '#7088B4', a: .1, sat: .85, bri: .97 },
  mystery: { tint: '#7A5EC0', a: .12, bri: .93, rim: '#B89BFF', dir: -2.3 },
  hype: { sat: 1.06 },
  'emo:happy': { tint: '#FFC070', a: .07 },
  'emo:sad': { tint: '#6A82B0', a: .1, sat: .85 },
  'emo:scared': { tint: '#4A5AAA', a: .12, bri: .94 },
  'emo:angry': { tint: '#FF8A40', a: .1, rim: '#FF9A50', dir: Math.PI / 2 },
  'emo:love': { tint: '#FF8FC0', a: .08 },
  'emo:shock': { tint: '#C8D4FF', a: .07 },
  'emo:triumph': { tint: '#FFC040', a: .1, rim: '#FFE07A', dir: -Math.PI / 2 },
};
// cast light for a look name or a params object (unknown looks: a mild share of their own tint, red turned warm)
function _l_castOf(look) {
  if (!look) return null;
  if (typeof look === 'string' && LIGHT.CAST[look]) return LIGHT.CAST[look];
  const P = LIGHT.look(look);
  let tint = P.tintA > .004 ? P.tint : (_l_isId(P.mul, '#ffffff') ? null : P.mul);
  if (tint) { const [r, g, b] = hex2rgb(tint); if (r > g * 1.6 && r > b * 1.6) tint = '#FF9A40'; }
  return { tint, a: tint ? Math.min(.12, .05 + P.tintA * .15) : 0, bri: clamp(lerp(1, P.bri, .3), .9, 1.05), sat: clamp(lerp(1, P.sat, .3), .85, 1.1) };
}
// combined cast light for a look at k plus a mood (LIGHT.emotion) at moodK: tint share capped at .15
LIGHT.castOf = (look, k = 1, mood = null, moodK = 1) => {
  const R = { tint: null, a: 0, bri: 1, sat: 1, rim: null, dir: 0 };
  for (const [Q, kk] of [[_l_castOf(look), k], [mood ? _l_castOf('emo:' + mood) : null, moodK]]) {
    if (!Q || kk <= .002) continue;
    const q = clamp(kk);
    R.bri *= lerp(1, Q.bri ?? 1, q); R.sat *= lerp(1, Q.sat ?? 1, q);
    if (Q.tint && Q.a) { R.tint = R.tint ? mixc(R.tint, Q.tint, Q.a * q / (R.a + Q.a * q)) : Q.tint; R.a = Math.min(.15, R.a + Q.a * q); }
    if (Q.rim) { R.rim = Q.rim; R.dir = Q.dir ?? -2.3; R.rimK = q; }
  }
  return R;
};
// LIGHT.castLight(c, look, k = 1, o = {mood, moodK, box [x, y, w, h], rimW px, rimK}) lights a layer that holds only the
//   cast (transparent elsewhere) with the look's mild cast light: brightness / saturation, a tint of at most 15 %,
//   and a soft rim on the light side. Alpha is preserved.
LIGHT.castLight = (c, look, k = 1, o = {}) => {
  const P = LIGHT.castOf(look, k, o.mood, o.moodK ?? 1), box = o.box || [0, 0, W, H];
  if (!P) return;
  c.save(); SCREEN(c); _l_clip(c, box);
  const f = [];
  if (Math.abs(P.bri - 1) > .003) f.push(`brightness(${P.bri.toFixed(4)})`);
  if (Math.abs(P.sat - 1) > .003) f.push(`saturate(${P.sat.toFixed(4)})`);
  if (f.length) _l_self(c, f.join(' '));
  if (P.tint && P.a > .004) { c.globalCompositeOperation = 'source-atop'; c.globalAlpha = Math.min(.15, P.a); c.fillStyle = P.tint; c.fillRect(box[0], box[1], box[2], box[3]); }
  c.restore();
  if (P.rim && (o.rimK ?? 1) > .002) {
    const M = _l_acq(1), R = _l_acq(1);
    try {
      const w = o.rimW ?? 8 * U, lx = Math.cos(P.dir), ly = Math.sin(P.dir);
      M.x.save(); _l_clip(M.x, box); M.x.drawImage(c.canvas, 0, 0); M.x.restore();
      const x = R.x; x.save(); _l_clip(x, box);
      x.drawImage(M.c, 0, 0);
      x.globalCompositeOperation = 'destination-out'; x.drawImage(M.c, -lx * w, -ly * w);
      x.globalCompositeOperation = 'source-in'; x.fillStyle = P.rim; x.fillRect(box[0], box[1], box[2], box[3]);
      x.globalCompositeOperation = 'copy'; x.filter = `blur(${(w * .3).toFixed(2)}px)`; x.drawImage(R.c, 0, 0); x.filter = 'none';
      x.globalCompositeOperation = 'destination-in'; x.drawImage(M.c, 0, 0); x.restore();
      c.save(); SCREEN(c); _l_clip(c, box); c.globalCompositeOperation = 'screen'; c.globalAlpha = clamp(.65 * (P.rimK ?? 1) * (o.rimK ?? 1)); c.drawImage(R.c, 0, 0); c.restore();
    } finally { _l_rel(M, R); }
  }
};
