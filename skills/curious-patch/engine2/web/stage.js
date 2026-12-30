// =====================================================================================
//  Stage: shot authoring helpers, loaded BEFORE shots.js (comp.js loads after it).
//    shot(t0, t1, draw, { tr, trDur, trO, settle })      one shot; draw(ctx, lt, t, info) -> fx
//    scene({...} | (lt, t) => ({...}))                    a draw function built on SCENE (the house recipe)
// =====================================================================================
// house numbers per format (bible/09 section 3): settles only on ~12 % (short) / ~5 % (long) of shots
const HOUSE = FORMAT === 'long'
  ? { push: .02, punch: .025, settleShare: .05, settle: .04, capY: .70, capSize: 92, maxWords: 3, maxChars: 18 }
  : { push: .039, punch: .028, settleShare: .12, settle: .06, capY: .645, capSize: 104, maxWords: 3, maxChars: 14 };
// shot(t0, t1, draw, { tr: transition into the NEXT shot (default 'cut'), trDur, trO, settle, push, punch })
function shot(t0, t1, draw, o = {}) { return Object.assign({ start: t0, end: t1, draw }, o); }
// SPOTS('livingRoom', {time: 'night'}) -> the set's spots (feet points), measured once off-screen and cached.
// Spots do not depend on time, so caching them keeps every frame a pure function of t.
const _spotCache = {};
function SPOTS(name, o = {}) {
  const key = name + JSON.stringify(o);
  if (!_spotCache[key]) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const S = SETS[name](c.getContext('2d'), CAM.base(), 0, Object.assign({ seed: 1 }, o)) || {};
    _spotCache[key] = S.spots || {};
  }
  return _spotCache[key];
}
const scene = o => (ctx, lt, t, info = {}) => {
  let u = typeof o === 'function' ? o(lt, t) : o;
  // beat: 'hook' | 'shock' | ... -> camera size / angle / push / settle / punches from the measured recipes (direct.js)
  if (u.beat && typeof DIRECT === 'function') {
    const d = DIRECT(u.beat, u);
    u = Object.assign({}, d, u, { style: Object.assign({}, d.style, u.style || {}), fx: Object.assign({}, d.fx, u.fx || {}) });
    if (!u.cam && d.cam) u.cam = d.cam;
    if (d.ui) u.ui = d.ui;                                    // the day title wraps the shot's own ui
    if (d._dayLen && u.fx.capHide === undefined) u.fx.capHide = lt < d._dayLen;
  }
  return SCENE(ctx, lt, t, Object.assign({ _settle: info.settle, _t0: t - lt, _dur: info.dur }, u));
};
// ---------- PROPS (v10.1): objects with an identity, a place and an owner over time ----------
// prop: { id, draw: PROP.x(...) (draw(ctx, w, u, lw, part, o) with part 'back' | 'front' | undefined = whole), w,
//   at: [x, y] resting world point (bottom centre), rot (rest rotation),
//   grip: [gx, gy] the grip point, offset from the bottom centre in px (default: the middle of the object),
//   grips: [[gxL, gyL], [gxR, gyR]] two handle points (a two-handed lift),
//   grab: { by: actorId, clip: 'pickup' | 'lift' (default 'pickup'), n: 1, hand: 'R' | 'L' (WORLD side) },
//         the contact time is READ from the holder's do-list (clip start + the clip's `at`), never authored twice;
//         { by, t } (an authored time) still works for old shots.
//   release: { clip: 'toss', n, into: containerId | to: [x, y], h (arc height), dur, spin }   (release = toss at)
//   container: { open (share of w that is the opening, .8), fill (0..1, how full: where contents come to rest) },
//   pop, gone, glow, front (drawn over the actors), noShadow }
// States: REST (at its place) -> HELD (placed from the holder's hand every frame, the hand angle carried with
// `follow`) -> AIR (a parabola from the release point) -> IN (inside its container: drawn between the container's
// back and front parts) or REST at `to`. Every state is a pure function of time.
const PROPS = {};
const _AT = { pickup: .5, toss: .36, lift: .55 };
const _rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
PROPS.gripOf = p => { const g = p.grip || [0, -p.w * .45], r = _rot(g, p.rot || 0); return [p.at[0] + r[0], p.at[1] + r[1]]; };
PROPS.gripsOf = p => (p.grips || [[-p.w * .5, -p.w * .5], [p.w * .5, -p.w * .5]]).map(g => { const r = _rot(g, p.rot || 0); return [p.at[0] + r[0], p.at[1] + r[1]]; });
// the container's resting point for contents and its opening (world x range)
PROPS.inside = (c, dx = 0) => { const h = c.w * (c.container.h ?? .62), fill = c.container.fill ?? .55; return [c.at[0] + dx, c.at[1] - h * fill]; };
PROPS.opening = c => { const o = (c.container.open ?? .8) * c.w / 2; return [c.at[0] - o, c.at[0] + o, c.at[1] - c.w * (c.container.h ?? .62)]; };
// the world box a resting prop really covers ([x0, y0, x1, y1]): drawn once off-screen with its rotation and
// scanned (a lying, rotated sock does not sit where its bottom-centre point suggests). Cached per prop shape.
const _pbbCache = {};
PROPS.bbox = p => {
  const key = p.id + '|' + p.w + '|' + (p.rot || 0);
  if (!_pbbCache[key]) {
    const S = Math.ceil(p.w * 4), c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d', { willReadFrequently: true });
    x.translate(S / 2, S * .75); x.rotate(p.rot || 0); try { p.draw(x, p.w, p.w, 4 * U); } catch (e) { }
    const d = x.getImageData(0, 0, S, S).data; let x0 = S, y0 = S, x1 = -1, y1 = -1;
    for (let yy = 0; yy < S; yy += 2) for (let xx = 0; xx < S; xx += 2) if (d[(yy * S + xx) * 4 + 3] > 30) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    _pbbCache[key] = x1 < 0 ? [-p.w / 2, -p.w, p.w / 2, 0] : [x0 - S / 2, y0 - S * .75, x1 - S / 2, y1 - S * .75];
  }
  const b = _pbbCache[key]; return [p.at[0] + b[0], p.at[1] + b[1], p.at[0] + b[2], p.at[1] + b[3]];
};
// contact / release times from the holder's do-list
function _propTimes(p, src) {
  const T = {}, g = p.grab;
  if (g) {
    if (g.t !== undefined) T.grab = g.t;
    else { const a = src[g.by], c = a && ACT.clipStart(a, g.clip || 'pickup', g.n || 1); if (c) T.grab = c[0] + ((c[2] || {}).at ?? _AT[c[1]] ?? .5); T.grabClip = c; }
  }
  const r = p.release || p.toss;
  if (r && g) {
    if (r.t !== undefined) T.rel = r.t;
    else { const a = src[g.by], c = a && ACT.clipStart(a, r.clip || 'toss', r.n || 1); if (c) T.rel = c[0] + ((c[2] || {}).at ?? _AT[c[1]] ?? .36); T.relClip = c; }
  }
  return T;
}
// world-side hand points of an evaluated actor: { L: { p: [x, y], a }, R: {...}, feet: { l, r } } (an off-screen draw:
// the same maths CP.draw uses for the visible frame, so the prop and the hand cannot disagree)
const _hw_c = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
function _handWorld(opts) {
  if (!_hw_c || !opts || opts.id === 'button') return {};
  _hw_c.setTransform(1, 0, 0, 1, 0, 0);
  const r = CP.draw(_hw_c, Object.assign({}, opts, { hold: null })), out = {}, fl = !!opts.flip;
  if (r && r.hands) for (const k of ['L', 'R']) { const h = r.hands[k]; if (h) out[fl ? (k === 'L' ? 'R' : 'L') : k] = { p: [h.wx, h.wy], a: h.wa || 0 }; }
  if (r && r.feet) { out.feet = {}; for (const k of ['L', 'R']) { const f = r.feet[k]; if (!f) continue; const pf = opts.pose && opts.pose.feet && opts.pose.feet[k]; out.feet[fl ? (k === 'L' ? 'r' : 'l') : k.toLowerCase()] = { x: f.x, y: f.y, a: f.a, miss: f.miss || 0, sole: f.sole, ty: f.ty, plant: !!(pf && pf.plant), slip: !!(pf && pf.slip) }; } }
  if (r) out.drop = r.drop;
  return out;
}
// hands of actor spec `a` at shot time tt (pure; cached per shot)
const _hcache = new Map();
function _handsAt(a, tt, X) {
  const key = X.t0.toFixed(4) + '|' + a.id + '|' + tt.toFixed(4) + '|' + X.sig;
  if (_hcache.has(key)) return _hcache.get(key);
  const e = ACT.eval(a, tt, X.t0 + tt, X.src), h = _handWorld(e.opts);
  if (_hcache.size > 4000) _hcache.clear();
  _hcache.set(key, h); return h;
}
// where a held prop is, from the hand point(s): { x, y, rot }
function _heldPose(p, H, T, lt, X) {
  const two = !!p.grips && (p.grab.hand === 'both' || !p.grab.hand);
  let hp, ang, g;
  if (two) {
    const a = H.L, b = H.R; if (!a || !b) return null;
    hp = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2];
    const G = p.grips, gv = [G[1][0] - G[0][0], G[1][1] - G[0][1]];
    ang = Math.atan2(b.p[1] - a.p[1], b.p[0] - a.p[0]) - Math.atan2(gv[1], gv[0]);
    g = [(G[0][0] + G[1][0]) / 2, (G[0][1] + G[1][1]) / 2];
  } else {
    const h = H[p.grab.hand || 'R']; if (!h) return null;
    hp = h.p; g = p.grip || [0, -p.w * .45];
    const H0 = X.hands0(p), a0 = H0 && H0[p.grab.hand || 'R'] ? H0[p.grab.hand || 'R'].a : h.a;
    // heldRot: the object swings from its resting angle to hang from the grip (a pendulum that rings out)
    let base = p.rot || 0;
    if (p.heldRot !== undefined) { const k = clamp((lt - T.grab) / (p.swing ?? .3)), e = smooth(k), l = Math.max(0, lt - T.grab - (p.swing ?? .3)); base = lerp(base, p.heldRot, e) + (p.heldRot - (p.rot || 0)) * .18 * Math.exp(-l * 5) * Math.sin(l * 13); }
    ang = base + (h.a - a0) * (p.follow ?? (p.heldRot !== undefined ? 0 : .6));
  }
  const r = _rot(g, ang);
  let x = hp[0] - r[0], y = hp[1] - r[1];
  // the hand may not land EXACTLY on the grip point: the object is pulled into the grip over 0.1 s, so it can
  // never jump on the contact frame (the residual is reported as HAND_CONTACT by the QA)
  const res = X.residual(p);
  if (res) { const k = Math.exp(-(lt - T.grab) / .1); x += res[0] * k; y += res[1] * k; }
  return { x, y, rot: ang };
}
function _propState(p, lt, X) {
  if (p.gone !== undefined && lt >= p.gone) return null;
  if (p.pop !== undefined && lt < p.pop) return null;
  const T = X.times(p), R = p.release || p.toss;
  if (T.rel !== undefined && lt >= T.rel) {
    const s0 = X.relPose(p), c = R.into && X.byId[R.into];
    const to = c ? PROPS.inside(c, R.dx || 0) : (R.to || p.at), dur = R.dur ?? .5, k = clamp((lt - T.rel) / dur);
    const h = R.h ?? 160 * U, x = lerp(s0.x, to[0], k), y = lerp(s0.y, to[1], k) - 4 * h * k * (1 - k);
    const rot = lerp(s0.rot, R.rot ?? 0, smooth(k)) + Math.sin(Math.PI * k) * (R.spin ?? 1.2);
    return { x, y, rot, state: k < 1 ? 'air' : c ? 'in' : 'rest', into: R.into, k, landed: T.rel + dur, t: T };
  }
  if (T.grab !== undefined && lt >= T.grab) {
    const hp = _heldPose(p, X.hands(p.grab.by, lt), T, lt, X);
    return Object.assign({ state: 'held', by: p.grab.by, t: T }, hp || { x: p.at[0], y: p.at[1], rot: p.rot || 0 });
  }
  return { x: p.at[0], y: p.at[1], rot: p.rot || 0, state: 'rest', t: T };
}
// container response: it bumps when something lands in it (squash at its base, rings out)
function _containerBump(c, lt, X) {
  let s = 0;
  for (const p of X.props) { const R = p.release || p.toss; if (!R || R.into !== c.id) continue; const T = X.times(p); if (T.rel === undefined) continue; const l = lt - (T.rel + (R.dur ?? .5)); if (l >= 0 && l < .6) s += .07 * Math.exp(-l * 9) * Math.cos(l * 30); }
  return s;
}
// v10.2 (LOOK C): a story object ({ story: true }) gets a dark separation rim and a soft shade, so it reads against a
// light or same-hue surface (the golden sock on a warm wall, a white sock on bedding). Drawn through two layers.
const _rimBufs = [];
function _rimLayer(i) { let c = _rimBufs[i]; if (!c) { c = document.createElement('canvas'); c.width = W; c.height = H; _rimBufs[i] = c; } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none'; x.shadowColor = 'transparent'; x.clearRect(0, 0, W, H); return c; }
function _propDraw(ctx, p, ps, lt, part, extra = {}) {
  if (typeof LOOK !== 'undefined' && LOOK.rim(p) && !extra._noRim && part !== 'back') {
    // the glow is drawn first on the frame (it must not become part of the dark rim), the object then gets the rim
    if (p.glow && part !== 'front') { ctx.save(); ctx.translate(ps.x, ps.y); FX.glow(ctx, lt, { t0: -1, x: 0, y: -p.w * .4, r: p.w * 1.5, col: p.glow }); ctx.restore(); }
    const L1 = _rimLayer(0), l1 = L1.getContext('2d'); l1.setTransform(ctx.getTransform());
    _propDraw(l1, p, ps, lt, part, Object.assign({}, extra, { _noRim: true, _noShadow: true, _noGlow: true }));
    const L2 = _rimLayer(1), l2 = L2.getContext('2d'); l2.drawImage(L1, 0, 0); l2.globalCompositeOperation = 'source-in'; l2.fillStyle = p.rimCol || '#30212B'; l2.fillRect(0, 0, W, H);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const r = (p.rimW ?? 4) * U * Math.sqrt(Math.abs(ctx.getTransform ? 1 : 1));
    ctx.save(); ctx.globalAlpha = .28; ctx.drawImage(L2, 3 * U, 7 * U); ctx.restore();      // a small soft drop shade
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.drawImage(L2, Math.cos(a) * r, Math.sin(a) * r); }
    ctx.drawImage(L1, 0, 0); ctx.restore();
    if (part !== 'front' && ps.state === 'rest' && typeof LIGHT !== 'undefined' && LIGHT.contact && !p.noShadow) LIGHT.contact(ctx, ps.x, ps.y + 2 * U, p.w * .55, .45);
    return;
  }
  ctx.save(); ctx.translate(ps.x, ps.y); ctx.rotate(ps.rot || 0);
  const popk = p.pop !== undefined ? backOut(clamp((lt - p.pop) / .18), 2) : 1;
  if (popk !== 1) ctx.scale(popk, popk);
  if (extra.bump) ctx.scale(1 + extra.bump * .6, 1 - extra.bump);
  if (p.glow && part !== 'front' && !extra._noGlow) FX.glow(ctx, lt, { t0: -1, x: 0, y: -p.w * .4, r: p.w * 1.5, col: p.glow });
  p.draw(ctx, p.w, p.w, 4 * U, part, Object.assign({ t: lt, state: ps.state }, extra));
  ctx.restore();
  if (!extra._noShadow && part !== 'front' && (ps.state === 'rest') && typeof LIGHT !== 'undefined' && LIGHT.contact && !p.noShadow) LIGHT.contact(ctx, ps.x, ps.y + 2 * U, p.w * .55, .35);
}
// the per-frame prop context: holders, cached times, release poses
function _propCtx(props, src, t0) {
  const byId = {}; for (const p of props) byId[p.id] = p;
  const sig = Object.values(src).map(a => a.id + JSON.stringify(a.do.map(d => [d[0], d[1]]))).join(';');
  const X = { props, src, byId, t0, sig, _T: {}, _rel: {}, _res: {}, _h0: {} };
  X.times = p => X._T[p.id] || (X._T[p.id] = _propTimes(p, src));
  X.hands = (id, tt) => src[id] ? _handsAt(src[id], tt, X) : {};
  X.hands0 = p => { if (X._h0[p.id] !== undefined) return X._h0[p.id]; const T = X.times(p); return (X._h0[p.id] = T.grab !== undefined ? X.hands(p.grab.by, T.grab) : null); };
  X.residual = p => {
    if (X._res[p.id] !== undefined) return X._res[p.id];
    const T = X.times(p); if (T.grab === undefined) return (X._res[p.id] = null);
    const H = X.hands0(p), saved = X.residual; X.residual = () => null;
    const ps = _heldPose(p, H, T, T.grab, X); X.residual = saved;
    return (X._res[p.id] = ps ? [p.at[0] - ps.x, p.at[1] - ps.y] : null);
  };
  X.relPose = p => {
    if (X._rel[p.id]) return X._rel[p.id];
    const T = X.times(p), ps = _heldPose(p, X.hands(p.grab.by, T.rel - 1e-3), T, T.rel - 1e-3, X);
    return (X._rel[p.id] = ps || { x: p.at[0], y: p.at[1], rot: p.rot || 0 });
  };
  return X;
}
// draw the props of one layer (front = over the actors): containers as back part -> contents -> front part
function _drawProps(ctx, lt, X, front) {
  const S = {}; for (const p of X.props) S[p.id] = _propState(p, lt, X);
  const inC = id => X.props.filter(q => { const s = S[q.id]; return s && (s.state === 'in' || s.state === 'air') && s.into === id; });
  const done = new Set();
  for (const p of X.props) {
    const s = S[p.id]; if (!s || s.state === 'held' || !!p.front !== front || done.has(p.id)) continue;
    if (s.into && (s.state === 'in' || s.state === 'air') && X.byId[s.into]) continue;   // drawn with its container
    if (p.container) {
      const bump = _containerBump(p, lt, X);
      _propDraw(ctx, p, s, lt, 'back', { bump });
      for (const q of inC(p.id)) { _propDraw(ctx, q, S[q.id], lt); done.add(q.id); }
      _propDraw(ctx, p, s, lt, 'front', { bump });
    } else _propDraw(ctx, p, s, lt);
    done.add(p.id);
  }
  return S;
}
// ---------- SCENE: the standard shot recipe ----------
// SCENE(ctx, lt, t, {
//   set: 'livingRoom' | fn(ctx, cam, t) , setO: {time, ...},
//   actors: [ACT.make(...)],
//   cam: CAM object | (lt, anchors) => cam | { on: id | [idA, idB] (two-shot), size: 'CU', side, angle: 'high'|'low',
//        angleK, dof, dx, dy, z, keys: [[lt, {...}]] }   (no cam: MS of the actor, two-shot of two or more),
//   style: { settle, push, pushMax, punches: [lt...] | 'words', float } (house style by default),
//   ots: { id, side: -1|1 }, pov: { walk, hands: 'phone'|'controller'|null, id },
//   world: (ctx, lt, t, A, cam) => {...} drawn in world space after actors, before the set foreground,
//   light: 'night' | { look, k } | (ctx, lt, t, A, cam) => {},  mood: 'sad' (LIGHT.emotion), moodK,
//   castLight: 'mild' (default: grades and moods light the cast only mildly, LIGHT.CAST) | 'graded' (old: full grade),
//   screen: (ctx, lt, t, A, cam) => {...} screen-space FX (warped with the picture),  ui: (ctx, lt, t) => {...},
//   fx: { shake, flash, capY, capX, capHide, glitch } })
// Anchors in A carry halfW (arm reach for the current pose) and the real hair-top height, and are corrected for sitting poses.
function SCENE(ctx, lt, t, o = {}) {
  if (typeof LOOK !== 'undefined') LOOK._scene = o.look || null;     // per-scene palette overrides (v10.2)
  try { return _SCENE(ctx, lt, t, o); } finally { if (typeof LOOK !== 'undefined') LOOK._scene = null; }
}
// window.__HIDE = { cast: true, props: true } draws the frame without them (the colour lab builds masks from it)
const _HIDE = k => typeof window !== 'undefined' && window.__HIDE && window.__HIDE[k];
function _SCENE(ctx, lt, t, o = {}) {
  // a diagnostic lock: the camera is exactly what the shot asks for (no float, push, punch, cut-in, shake, style)
  if (o.lockCam) o = Object.assign({}, o, { style: { push: 0, float: false, punches: [] }, cutIn: 0, camRaw: true, fx: Object.assign({}, o.fx || {}, { shake: 0, autoPunch: false }) });
  let actors = o.actors || [];
  const props = o.props || [];
  let PX = null;
  if (props.length) {
    // contact targets come from the props (authored once): a pickup reaches the prop's grip point, a lift the
    // prop's two handles, a toss aims at the container opening. Params the shot set itself are kept.
    const src0 = {}; for (const a of actors) src0[a.id] = a;
    const inject = (a, name, n, add) => {
      const c = ACT.clipStart(a, name, n); if (!c) return a;
      const doL = a.do.map(d => d === c ? [d[0], d[1], Object.assign({}, add, d[2] || {})] : d);
      return Object.assign({}, a, { do: doL });
    };
    actors = actors.map(a => {
      for (const p of props) {
        if (!p.grab || p.grab.by !== a.id || p.grab.t !== undefined) continue;
        const clip = p.grab.clip || 'pickup';
        if (clip === 'pickup') a = inject(a, 'pickup', p.grab.n || 1, { target: PROPS.gripOf(p), hand: p.grab.hand || 'R' });
        if (clip === 'lift') a = inject(a, 'lift', p.grab.n || 1, { grips: PROPS.gripsOf(p) });
        const R = p.release || p.toss;
        if (R && R.t === undefined) { const c = R.into && props.find(q => q.id === R.into); a = inject(a, R.clip || 'toss', R.n || 1, { target: c ? PROPS.inside(c, R.dx || 0) : R.to, hand: p.grab.hand || 'R' }); }
      }
      return a;
    });
    const src = {}; for (const a of actors) src[a.id] = a;
    PX = _propCtx(props, src, t - lt);
    // a held prop is drawn BY the holder (cast.js hold, world mode): between the body and the gripping arm(s)
    actors = actors.map(a => {
      const p = props.find(q => q.grab && q.grab.by === a.id && (() => { const s = _propState(q, lt, PX); return s && s.state === 'held'; })());
      if (!p) return a;
      const two = !!p.grips && (p.grab.hand === 'both' || !p.grab.hand), wk = p.grab.hand || 'R';
      const lk = a.flip ? (wk === 'R' ? 'L' : 'R') : wk;
      return Object.assign({}, a, { hold: { world: true, under: two ? 'both' : true, hand: lk, draw: (c, WP) => {
        const H = {}; for (const k in WP) H[a.flip ? (k === 'L' ? 'R' : 'L') : k] = { p: [WP[k].x, WP[k].y], a: WP[k].a };
        const ps = _heldPose(p, H, PX.times(p), lt, PX); if (ps && !_HIDE('props')) _propDraw(c, p, Object.assign({ state: 'held' }, ps), lt);
      } } });
    });
  }
  const by = {}; for (const a of actors) by[a.id] = a;
  // 1. anchors first: the camera frames characters where they are at this moment
  const A = {}, E = {};
  for (const a of actors) { const e = ACT.eval(a, lt, t, by); E[a.id] = e; A[a.id] = _st_anchor(a, e); a._anchor = A[a.id]; }
  // 2. camera
  if (o.cam && o.cam.lock !== undefined && !o.cam.lockA) {
    const L = {}; for (const a of actors) L[a.id] = _st_anchor(a, ACT.eval(a, o.cam.lock, t - lt + o.cam.lock, by));
    o.cam = Object.assign({}, o.cam, { lockA: L });
  }
  let cam = _resolveCam(o.cam, lt, A);
  const st = Object.assign({ settle: o._settle, push: o._push ?? HOUSE.push, float: true }, o.style || {});
  if (st.punches === 'words') st.punches = _wordPunches(o._t0 ?? (t - lt), o._t1 ?? (t - lt + 99)).map(x => x - (t - lt));
  // beat recipes (direct.js): punch on keyword chunks or on every chunk, an impact on the first keyword, a dutch roll
  if (st.punchOn && st.punchOn !== 'none' && typeof CHUNKS !== 'undefined') {
    const s0 = t - lt;
    const hits = CHUNKS.filter(c => c.s >= s0 - .02 && c.s < s0 + 8 && (st.punchOn === 'every_chunk' || c.key >= 0)).map(c => c.s - s0);
    st.punches = hits.map(h => [h, st.punchMag ?? HOUSE.punch]);
    if (st.impactMag && hits.length) { st.impact = hits[0]; }
  }
  if (o.camRaw !== true) cam = CAM.style(cam, lt, st);
  if (st.roll) cam = CAM.roll(cam, lt, st.roll, 0, .25);
  if (o.fx && o.fx.shake) cam = withShake(cam, Array.isArray(o.fx.shake) ? o.fx.shake : CAM.shake(lt, o.fx.shakeT0 ?? 0, o.fx.shake));
  if (o.pov) { const [bx, by2] = POV.bob(lt, o.pov.walk || 0); cam = Object.assign({}, cam, { sx: (cam.sx || 0) + bx, sy: (cam.sy || 0) + by2 }); }
  // 2b. a shot that outlasts a beat cuts to a second size on the next spoken word (the competitor changes
  // picture about every 0.8 s). The zoom is about the face, so the eye does not have to move. Close-ups pull
  // back, everything else goes in. o.cutIn: [lt, factor] to choose, 0 to hold the shot.
  const cut = o.cutIn ?? _autoCutIn(o, lt);
  if (cut && lt >= cut[0]) cam = _cam_z(cam, cam.z * cut[1]);
  // 3. set
  let S = { floor: FLOOR, spots: {}, fg: () => { } };
  const setFn = typeof o.set === 'function' ? o.set : (o.set && SETS[o.set]);
  if (setFn) S = setFn(ctx, cam, t, Object.assign({ seed: 1 }, o.setO || {})) || S;
  else { ctx.fillStyle = o.bg || PAL.cream; SCREEN(ctx); ctx.fillRect(0, 0, W, H); }
  if (o.backdrop && typeof LIGHT !== 'undefined') LIGHT.backdrop(ctx, o.backdrop.k ?? 1, o.backdrop);
  // character first: the room behind the cast is calmed a touch (less saturated, a breath lighter), more in
  // close-ups, so the eye lands on the face and then travels to the set (bible/10_COLOUR.md)
  // v10.2: environment treatment (LOOK B / C) replaces the v10.1 pale wash, which made every room lighter and flatter
  const _lookOn = typeof LOOK !== 'undefined' && LOOK.on();
  if (_lookOn) {
    LOOK.envTreat(ctx, o);
    const _game = ['lava', 'obby', 'skyIsland', 'patchPark'].includes(o.set);
    if (o.haze === undefined && _game) o = Object.assign({}, o, { haze: { y0: 0, y1: H * .55, col: '#EDE3EA', a: .34 } });
    if (o.haze) { SCREEN(ctx); ctx.save(); const hz = o.haze, g = ctx.createLinearGradient(0, hz.y0 ?? 0, 0, hz.y1 ?? H * .5); g.addColorStop(0, rgba(hz.col || '#F6E6F0', hz.a ?? .35)); g.addColorStop(1, rgba(hz.col || '#F6E6F0', 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    const fid = o.focus !== undefined ? o.focus : (actors[0] && actors[0].id);
    const fp = Array.isArray(fid) ? toView(cam, fid[0], fid[1]) : (fid && A[fid] ? toView(cam, A[fid].headX, A[fid].headY + A[fid].headW * .6) : null);
    if (o.keyLight !== false) LOOK.keyLight(ctx, fp, Object.assign({ r: Math.max(W, H) * (FORMAT === 'long' ? .5 : .45) }, o.keyLight || {}));
    // local backing: behind an actor ({ id }) or behind a world point / object ({ at: [x, y], r }) - a soft cool field
    // on the environment layer, so a same-hue subject (yellow Mina, the golden sock) separates from its wall
    if (o.backing) for (const b of [].concat(o.backing)) {
      const z = cam.z || 1;
      if (b.at) { const [bx, by] = toView(cam, b.at[0], b.at[1]); LOOK.backing(ctx, Object.assign({ x: bx, y: by, rx: (b.r ?? 120 * U) * z * (b.sx ?? 1), ry: (b.r ?? 120 * U) * z * (b.sy ?? 1) }, b)); continue; }
      const a = A[b.id]; if (!a) continue; const [hx, hy] = toView(cam, a.headX, a.headY + a.headW * (b.dy ?? .9)); LOOK.backing(ctx, Object.assign({ x: hx, y: hy, rx: a.headW * z * (b.sx ?? 1.6), ry: a.headW * z * (b.sy ?? 2.1) }, b));
    }
  }
  if (actors.length && o.calm !== 0 && !(_lookOn && o.calm === undefined)) {
    const k = o.calm ?? clamp(.08 + ((cam.z || 1) - 1) * .07, .08, .2);
    ctx.save(); SCREEN(ctx);
    // a plain pale wash, not a 'saturation' blend: the blend mode tripled the render time
    ctx.globalAlpha = k; ctx.fillStyle = '#F6ECE2'; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  // a set grade or mood lights the cast only mildly (bible/09: the cast is never tinted red / purple by a grade):
  // the cast is drawn into its own layer, the whole frame is graded, then the cast is laid back with LIGHT.castLight
  const look = typeof o.light === 'string' ? o.light : (o.light && typeof o.light === 'object' && o.light.look ? o.light.look : null);
  const lookK = typeof o.light === 'object' && o.light ? (o.light.k ?? 1) : 1;
  const protect = (look || o.mood) && o.castLight !== 'graded' && actors.length && typeof LIGHT !== 'undefined' && LIGHT.castLight;
  // 4. characters
  applyCam(ctx, cam, 1);
  if (o.behind) o.behind(ctx, lt, t, A, cam, S);
  let PS = null;
  if (PX && !_HIDE('props')) { applyCam(ctx, cam, 1); PS = _drawProps(ctx, lt, PX, false); }
  let Lc = null, Lo = null;
  // Clean dialogue reverse angle. Off-camera partners still drive eyelines and blocking.
  const single=o.single && actors.some(a=>a.id===o.single)?o.single:null;
  if (protect) {
    if (o.shadows !== false && !_HIDE('cast')) _st_shadows(ctx, single?actors.filter(a=>a.id===single):actors, E, cam);
    Lc = _st_layer(0); const lc = Lc.getContext('2d'); applyCam(lc, cam, 1);
    if (!_HIDE('cast')) ACT.drawAll(lc, actors, lt, t, { single, shadow: false });
    SCREEN(ctx); ctx.drawImage(Lc, 0, 0);
    // everything drawn over the cast (world FX, set foreground, OTS shoulder) keeps the grade: it masks the cast layer
    Lo = _st_layer(1); const lo = Lo.getContext('2d');
    if (o.world) { applyCam(lo, cam, 1); o.world(lo, lt, t, A, cam, S); }
    if (PX && !_HIDE('props')) { applyCam(lo, cam, 1); _drawProps(lo, lt, PX, true); }
    applyCam(lo, cam, 1);
    if (S.fg) S.fg(lo);
    if (o.ots) _ots(lo, o.ots, cam, lt);
    SCREEN(ctx); ctx.drawImage(Lo, 0, 0);
  } else {
    if (!_HIDE('cast')) ACT.drawAll(ctx, actors, lt, t, { single, shadow: o.shadows !== false });
    if (o.world) { applyCam(ctx, cam, 1); o.world(ctx, lt, t, A, cam, S); }
    if (PX && !_HIDE('props')) { applyCam(ctx, cam, 1); _drawProps(ctx, lt, PX, true); }
    // 5. foreground of the set, over-the-shoulder character
    applyCam(ctx, cam, 1);
    if (S.fg) S.fg(ctx);
    if (o.ots) _ots(ctx, o.ots, cam, lt);
  }
  // 5b. diagnostics (DIAG = true in episode.js): planted feet (green) / lifted (grey) / sliding on purpose (orange),
  // hand hold points (cyan), prop grip points (magenta), container openings, clip events (yellow, +-3 frames)
  if (typeof DIAG !== 'undefined' && DIAG) _diag(ctx, cam, lt, actors, E, PX);
  // 6. light
  SCREEN(ctx);
  if (typeof LIGHT !== 'undefined') {
    if (typeof o.light === 'function') o.light(ctx, lt, t, A, cam);
    else if (typeof o.light === 'string') LIGHT.grade(ctx, o.light, 1, { t });
    else if (o.light && o.light.look) LIGHT.grade(ctx, o.light.look, o.light.k ?? 1, { t });
    if (o.mood) LIGHT.emotion(ctx, o.mood, o.moodK ?? 1, { t });
  }
  if (protect) {
    const C = _st_layer(2), cc = C.getContext('2d');
    cc.setTransform(1, 0, 0, 1, 0, 0); cc.globalAlpha = 1; cc.filter = 'none'; cc.globalCompositeOperation = 'copy'; cc.drawImage(Lc, 0, 0);
    cc.globalCompositeOperation = 'source-over';
    const box = _st_box(A, cam), hw = Math.max(...Object.values(A).map(a => a.headW || 0)) * (cam.z || 1);
    LIGHT.castLight(cc, look, lookK, { mood: o.mood, moodK: o.moodK ?? 1, box, rimW: clamp(hw * .05, 3 * U, 22 * U), t });
    cc.globalCompositeOperation = 'destination-out'; cc.drawImage(Lo, 0, 0); cc.globalCompositeOperation = 'source-over';
    SCREEN(ctx); ctx.drawImage(C, 0, 0);
  }
  // 7. screen-space FX, then the keystone of a high / low angle, then POV hands (the viewer's own hands are not warped)
  if (o.screen) { SCREEN(ctx); o.screen(ctx, lt, t, A, cam, S); }
  if (cam.key) CAM.warp(ctx, cam);
  if (o.pov && o.pov.hands) { SCREEN(ctx); _povHands(ctx, o.pov, lt); }
  const fx = Object.assign({}, o.fx || {});
  if (o.ui) fx.ui = o.ui;
  fx.cam = cam; fx.anchors = A;
  if (cam.focX !== undefined) fx.focus = toView(cam, cam.focX, cam.focY);
  _captionClear(fx, cam, A, { E, props, lt, t, PX, single });
  // tools/review.js asks every shot what it put on screen (camera, cast, where the faces landed)
  if (typeof window !== 'undefined' && window.__REVIEW) window.__REVIEW.push({ cam, intent: (o.cam && o.cam._intent) || null, cast: actors.map(a => ({ id: a.id, onSet: !single || a.id===single, opts: E[a.id].opts, anchor: A[a.id], hands: _handWorld(E[a.id].opts), flip: !!E[a.id].opts.flip, face: E[a.id].opts.face, mouth: E[a.id].opts.mouth, look: E[a.id].opts.look, headTurn: E[a.id].opts.headTurn, events: ACT.timeline(a), faces: a.faces || null, speaks: a.speaks || null, squash: E[a.id].opts.squash, lean: E[a.id].opts.lean })), fx, props: props.map(p => ({ id: p.id, s: PX ? _propState(p, lt, PX) : null, times: PX ? PX.times(p) : null, grip: p.grips ? PROPS.gripsOf(p) : PROPS.gripOf(p), open: p.container ? PROPS.opening(p) : null, w: p.w })), lt });
  return fx;
}
function _diag(ctx, cam, lt, actors, E, PX) {
  applyCam(ctx, cam, 1); ctx.save(); const z = cam.z || 1, r = 9 * U / z;
  ctx.lineWidth = 3 * U / z; ctx.font = `${Math.round(26 * U / z)}px Fredoka`;
  for (const a of actors) {
    const h = _handWorld(E[a.id].opts);
    for (const k of ['l', 'r']) { const f = h.feet && h.feet[k]; if (!f) continue; ctx.fillStyle = f.slip ? '#FF8A00' : f.plant ? '#00E060' : '#9AA0AA'; ctx.fillRect(f.x - r, f.y - r, 2 * r, 2 * r); ctx.strokeStyle = '#000'; ctx.strokeRect(f.x - r, f.y - r, 2 * r, 2 * r); }
    for (const k of ['L', 'R']) { const q = h[k]; if (!q) continue; ctx.beginPath(); ctx.arc(q.p[0], q.p[1], r, 0, TAU); ctx.fillStyle = '#00E5FF'; ctx.fill(); ctx.strokeStyle = '#000'; ctx.stroke(); }
    for (const e of ACT.timeline(a)) if (Math.abs(e[0] - lt) <= 3 / FPS + 1e-6 && e[2] !== null && e[2] !== undefined) { ctx.beginPath(); ctx.arc(e[2], e[3], r * 2.6, 0, TAU); ctx.strokeStyle = '#FFE600'; ctx.lineWidth = 5 * U / z; ctx.stroke(); ctx.fillStyle = '#FFE600'; ctx.fillText(e[1], e[2] + r * 3, e[3] - r * 2); ctx.lineWidth = 3 * U / z; }
  }
  if (PX) for (const p of PX.props) {
    const gs = p.grips ? PROPS.gripsOf(p) : [PROPS.gripOf(p)], st = _propState(p, lt, PX);
    if (st && st.state === 'rest') for (const g of gs) { ctx.strokeStyle = '#FF00D4'; ctx.beginPath(); ctx.moveTo(g[0] - r, g[1] - r); ctx.lineTo(g[0] + r, g[1] + r); ctx.moveTo(g[0] + r, g[1] - r); ctx.lineTo(g[0] - r, g[1] + r); ctx.stroke(); }
    if (p.container) { const o = PROPS.opening(p); ctx.strokeStyle = '#FF00D4'; ctx.setLineDash([8 * U / z, 6 * U / z]); ctx.beginPath(); ctx.moveTo(o[0], o[2]); ctx.lineTo(o[1], o[2]); ctx.stroke(); ctx.setLineDash([]); }
    if (st) { ctx.fillStyle = '#FF00D4'; ctx.fillText(p.id + ' ' + st.state.toUpperCase(), st.x + p.w * .4, st.y - p.w * .2); }
  }
  ctx.restore();
  SCREEN(ctx); ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, 330 * U, 52 * U); ctx.fillStyle = '#FFF'; ctx.font = `${Math.round(30 * U)}px Fredoka`; ctx.fillText(`lt ${lt.toFixed(3)}  f ${Math.round(lt * FPS)}`, 12 * U, 36 * U); ctx.restore();
}
// anchor with the pose: a sitting character's head is lower (the legs fold), halfW = arm reach for the pose
function _st_anchor(a, e) {
  const an = Object.assign({}, e.anchor), pose = (e.opts && e.opts.pose) || {};
  if (a.id !== 'button' && typeof CP !== 'undefined' && CP.metrics) {
    const top = _st_top(a.id); if (top) an.height = top * a.s;       // the real hair top (buns, pigtails), measured once
    if (pose.sit) { const g = CP.metrics(a.id, a.s); const drop = (g.legH || 0) * .55; an.headY += drop; an.height -= drop; }
    if (CP.halfWidth) an.halfW = CP.halfWidth(a.id, a.s, pose);
  }
  return an;
}
// height from the feet to the top-most drawn pixel (hair, bun, accessories) per scale unit s, standing idle.
// Drawn once per character off-screen and cached (depends only on the id), so framing keeps the real head top in frame.
const _st_tops = {};
function _st_top(id) {
  if (_st_tops[id] !== undefined) return _st_tops[id];
  let r = 0;
  try {
    const s = 100, c = document.createElement('canvas'); c.width = 500; c.height = 700;
    const x = c.getContext('2d', { willReadFrequently: true });
    CP.draw(x, { id, x: 250, y: 660, s, pose: 'idle', face: 'happy', t: 0 });
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let top = -1;
    for (let y = 0; y < c.height && top < 0; y++) for (let i = y * c.width * 4 + 3, e = i + c.width * 4; i < e; i += 4) if (d[i] > 40) { top = y; break; }
    if (top > 0) r = (660 - top) / s;
  } catch (err) { r = 0; }
  return (_st_tops[id] = r);
}
// contact shadows on the floor (graded with the set), same placement as ACT.draw's own shadow
function _st_shadows(ctx, actors, E, cam) {
  if (typeof LIGHT === 'undefined' || !LIGHT.contact) return;
  applyCam(ctx, cam, 1);
  for (const a of actors) {
    const e = E[a.id]; if (!e || (e.opts.pose && e.opts.pose.sit)) continue;
    const lift = Math.max(0, a.y - e.anchor.y), k = 1 - Math.min(.6, lift / (a.s * 3));
    LIGHT.contact(ctx, e.anchor.x, a.y + 2 * U, CP.halfWidth(a.id, a.s, 'idle') * 1.3 * k, .5 * (1 - Math.min(.7, lift / (a.s * 3))));
  }
}
// screen box around every actor (pre-warp), padded, for clipping the cast light work
function _st_box(A, cam) {
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (const a of Object.values(A)) {
    const r = (a.halfW || a.headW * 1.3) * 1.15, top = a.y - a.height - a.headW * .4;
    for (const [x, y] of [[a.headX - r, top], [a.headX + r, top], [a.headX - r, a.y + a.headW * .3], [a.headX + r, a.y + a.headW * .3]]) {
      const p = toScreen(cam, x, y); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
    }
  }
  const pad = 40 * U;
  x0 = Math.max(0, Math.floor(x0 - pad)); y0 = Math.max(0, Math.floor(y0 - pad)); x1 = Math.min(W, Math.ceil(x1 + pad)); y1 = Math.min(H, Math.ceil(y1 + pad));
  return x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0, y1 - y0] : [0, 0, W, H];
}
// three full-frame layers SCENE reuses for the cast light (contents never survive a call)
const _st_bufs = [];
function _st_layer(i) {
  let c = _st_bufs[i];
  if (!c) { c = document.createElement('canvas'); c.width = W; c.height = H; _st_bufs[i] = c; }
  const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none'; x.clearRect(0, 0, W, H);
  return c;
}
// never put the caption over a face: long-form moves it into the empty side of the frame (as the
// reference does), short-form moves it under the chin, or above the head when there is no room
function _captionClear(fx, cam, A, ctxo) {
  if (fx.capY !== undefined || fx.capX !== undefined || fx.capHide) return;
  const cy = HOUSE.capY * H, ch = HOUSE.capSize * U * 1.25, cw = W * (FORMAT === 'long' ? .42 : .7);
  for (const a of Object.values(A)) {
    const [hx, hy] = toView(cam, a.headX, a.headY), hw = a.headW * (cam.z || 1) * (cam.key ? CAM.keyMag(cam.key, hy) : 1);
    const top = hy - hw * .5, bot = hy + hw * .55, l = hx - hw * .55, r = hx + hw * .55;
    if (bot < cy - ch / 2 || top > cy + ch / 2 || r < CX - cw / 2 || l > CX + cw / 2) continue;
    if (FORMAT === 'long') {
      const room = hx < CX ? W - r : l;
      fx.capX = hx < CX ? clamp(r + room / 2, W * .3, W * .82) : clamp(l - room / 2, W * .18, W * .7);
    } else {
      const below = bot + ch * .7;
      fx.capY = below < H * .9 ? below : Math.max(H * .12, top - ch * .7);
    }
    break;
  }
  // EPISODE.captionProtect: false keeps the V10 placement (faces only) for an episode that needs it
  if (ctxo && EP.captionProtect !== false) _captionProtect(fx, cam, A, ctxo);
}
// V11 caption intelligence: after the face rule, if the caption of THIS moment would cover a chest emblem (Pip's
// patch, Mina's strawberry), a hand (Dad's watch) or a story prop, move it to the nearest candidate inside the mobile
// safe band that covers less (faces weigh most). No caption at this moment, or nothing covered: nothing changes.
const _cap_m = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
function _captionBox(t) {
  if (typeof CHUNKS === 'undefined' || !_cap_m) return null;
  const c = CHUNKS.find(c => t >= c.s && t < c.e); if (!c) return null;
  const size = CAPCFG.size; _cap_m.font = `${CAPCFG.weight} ${size}px "${CAPCFG.font}"`;
  const sp = _cap_m.measureText(' ').width, tw = c.show.reduce((a, s) => a + _cap_m.measureText(s).width, 0) + sp * (c.show.length - 1);
  const fit = Math.min(1, (W * (FORMAT === 'long' ? .7 : .88)) / tw);
  return { w: tw * fit + size * .3, h: size * fit * 1.15 };
}
function _captionTargets(cam, A, o) {
  const z = cam.z || 1, out = [];
  const box = (x, y, rw, rh, wgt, kind) => { const [sx, sy] = toView(cam, x, y); out.push({ x0: sx - rw * z, x1: sx + rw * z, y0: sy - rh * z, y1: sy + rh * z, wgt, kind }); };
  for (const [id, a] of Object.entries(A)) {
    if (o.single && id !== o.single) continue;
    box(a.headX, a.headY, a.headW * .55, a.headW * .52, 40, 'face ' + id);
    const look = typeof CP !== 'undefined' && CP.CAST && CP.CAST[id], e = o.E && o.E[id];
    if (!e || id === 'button' || !CP.metrics) continue;
    const g = CP.metrics(id, e.opts.s || S0);
    if (look && look.emblem) box(a.headX + (look.top === 'jacket' ? -g.tW * .25 : 0), a.y + g.tY + g.tH * .4, g.u * .26, g.u * .26, 4, 'emblem ' + id);
    const h = _handWorld(e.opts);
    for (const k of ['L', 'R']) if (h[k]) box(h[k].p[0], h[k].p[1], g.u * .22, g.u * .22, id === 'dad' ? 5 : 3, (id === 'dad' ? 'watch hand ' : 'hand ') + id);
  }
  if (o.PX) for (const p of o.props || []) {
    if (!p.story) continue;
    const st = _propState(p, o.lt, o.PX); if (!st || st.gone) continue;
    box(st.x, st.y - p.w * .4, p.w * .5, p.w * .45, 3, 'prop ' + p.id);
  }
  return out;
}
function _captionProtect(fx, cam, A, o) {
  const cb = _captionBox(o.t); if (!cb) return;
  const tg = _captionTargets(cam, A, o); if (!tg.length) return;
  const bx = fx.capX ?? CX, by = fx.capY ?? HOUSE.capY * H;
  // cost of a caption position: faces weigh 40, Dad's watch hand 5, emblems 4, story props 3, other hands 2
  const cost = (x, y) => {
    let f = 0, s = 0; const x0 = x - cb.w / 2, x1 = x + cb.w / 2, y0 = y - cb.h / 2, y1 = y + cb.h / 2;
    for (const b of tg) { const ix = Math.max(0, Math.min(x1, b.x1) - Math.max(x0, b.x0)), iy = Math.max(0, Math.min(y1, b.y1) - Math.max(y0, b.y0)); if (ix && iy) { const k = b.wgt * ix * iy / Math.max(1, (b.x1 - b.x0) * (b.y1 - b.y0)); if (b.kind.startsWith('face')) f += k; else s += k; } }
    return [f, s];
  };
  const [f0, s0] = cost(bx, by); if (f0 + s0 < .02) return;
  // stage 1: the best position inside the house caption band (portrait centre-low, down to the house line or the V10
  // under-chin position; landscape the lower frame). Stage 2, only if a face would still be covered over 15 %: anywhere
  // in the safe frame (the caption detector of qa.py only sees the band, so this costs measured coverage on purpose)
  const long = FORMAT === 'long', bHi = long ? .9 * H - cb.h / 2 : Math.max(HOUSE.capY * H, by);
  const ranges = [[(long ? .58 : .56) * H, bHi], [(long ? .1 : .15) * H + cb.h / 2, bHi]];
  const xs = long ? [bx, CX, W * .3, W * .7] : [CX, W * .38, W * .62];
  const tot = ([f, s]) => f + s;
  let best = [tot([f0, s0]), bx, by, f0];
  for (const [lo, hi] of ranges) {
    for (const x of xs) for (let y = lo; y <= hi + 1; y += cb.h * .45) {
      const x2 = clamp(x, cb.w / 2 + 40 * U, W - cb.w / 2 - 40 * U), c = cost(x2, y), v = tot(c) + .6 * Math.abs(y - by) / H + .3 * Math.abs(x2 - bx) / W;
      if (v < best[0] - .02) best = [v, x2, y, c[0]];
    }
    if (best[3] < .15 * 40) break;           // no face covered over 15 %: stay in the band
  }
  if (best[1] !== bx) fx.capX = best[1];
  if (best[2] !== by) fx.capY = best[2];
}
function _autoCutIn(o, lt) {
  const dur = o._dur, t0 = o._t0;
  if (!dur || dur < 1.3 || o.day !== undefined || o.pov || !(o.actors || []).length || typeof _WORDS === 'undefined') return null;
  const w = _WORDS.find(w => w.s - t0 >= .55 && w.s - t0 <= dur - .45);
  if (!w) return null;
  const c = o.cam || {}, k = Array.isArray(c.on) ? 1.14 : /CU/.test(c.size || '') ? .8 : 1.3;
  return [w.s - t0, k];
}
function _resolveCam(c, lt, A) {
  if (!c) {
    const ids = Object.keys(A);
    if (ids.length >= 2) { const s = ids.map(i => A[i]).sort((a, b) => a.headX - b.headX); return CAM.frame2(s[0], s[s.length - 1], {}); }
    return ids.length ? CAM.frame(A[ids[0]], 'MS') : CAM.base();
  }
  if (typeof c === 'function') return c(lt, A);
  if (c.keys) return CAM.base(kf(lt, c.keys, c.ease ? EASE[c.ease] : ease));
  if (c.on !== undefined) {
    let cam;
    // lock: frame the actor where it stands at shot time c.lock (0 = the first frame) and HOLD that framing, so
    // a jump, launch or gap reads against a still world (the camera must not ride up with the jumper)
    if (c.lock !== undefined && c.lockA) A = c.lockA;
    // also: [x, y] feet points that must stay in frame too (the landing platform of a jump): framed as a two-shot
    if (c.also && !Array.isArray(c.on)) {
      const a = A[c.on] || Object.values(A)[0], pts = c.also.map(([x, y]) => Object.assign({}, a, { x, y, headX: x, headY: y - (a.y - a.headY) }));
      const all = [a, ...pts].sort((p, q) => p.headX - q.headX);
      let cam = CAM.frame2(all[0], all[all.length - 1], Object.assign({}, c, { feet: true }));
      if (c.angle) cam = CAM.angle(cam, c.angle, c.angleK ?? 1);
      return cam;
    }
    if (Array.isArray(c.on)) cam = CAM.frame2(A[c.on[0]], A[c.on[1]], c);
    else cam = CAM.frame(A[c.on] || Object.values(A)[0], c.size || 'MS', c);
    if (c.angle) cam = CAM.angle(cam, c.angle, c.angleK ?? 1);
    if (c.dof) cam.dof = c.dof;
    if (c.to) cam = CAM.dolly(cam, Object.assign({}, cam, c.to), lt, c.t0 ?? 0, c.t1 ?? 1, c.ease ? EASE[c.ease] : ease);
    return cam;
  }
  return CAM.base(c);
}
// over-the-shoulder: the back of another character's head and shoulder, big and blurred in the foreground
function _ots(ctx, o, cam, lt) {
  const L = CP.CAST[o.id] || CP.CAST.pip, side = o.side || -1;
  layer(ctx, { blur: o.blur ?? 10 * U }, lc => {
    SCREEN(lc);
    const x = CX + side * W * (FORMAT === 'long' ? .36 : .34), y = H * 1.02, s = (FORMAT === 'long' ? H : W) * .62;
    lc.translate(x + Math.sin(lt * .8) * 6 * U, y);
    panel(lc, -s * .62, -s * .62, s * 1.24, s * .8, L.shirt, { r: s * .1, lw: 6 * U });        // shoulders
    panel(lc, -s * .4, -s * 1.28, s * .8, s * .74, L.skin, { r: s * .2, lw: 6 * U });         // back of head
    if (L.hairCol) { lc.save(); rrect(lc, -s * .4, -s * 1.28, s * .8, s * .74, s * .2); lc.clip(); lc.fillStyle = L.hairCol; lc.fillRect(-s * .5, -s * 1.4, s, s * .8); lc.restore(); rrect(lc, -s * .4, -s * 1.28, s * .8, s * .74, s * .2); fillStroke(lc, null, 6 * U); }
  });
}
// first-person hands at the bottom of the frame, holding a phone or a controller
function _povHands(ctx, o, lt) {
  const L = CP.CAST[o.id || 'pip'], sk = L.skin, sl = L.sleeve, s = (FORMAT === 'long' ? H : W) * .22;
  const by = H + s * .25 + Math.sin(lt * 1.3) * 6 * U;
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(CX + sd * s * 1.25, by); ctx.rotate(sd * -.25);
    panel(ctx, -s * .36, -s * 1.1, s * .72, s * 1.3, sl, { r: s * .12, lw: 6 * U });
    panel(ctx, -s * .38, -s * 1.5, s * .76, s * .5, sk, { r: s * .14, lw: 6 * U });
    ctx.restore();
  }
  if (o.hands === 'phone') { ctx.save(); ctx.translate(CX, by - s * 1.55); ctx.rotate(Math.sin(lt * .9) * .02); panel(ctx, -s * .9, -s * 1.6, s * 1.8, s * 1.9, '#2E2B4A', { r: s * .18, lw: 7 * U }); if (o.screen) { ctx.save(); rrect(ctx, -s * .8, -s * 1.5, s * 1.6, s * 1.7, s * .1); ctx.clip(); o.screen(ctx, -s * .8, -s * 1.5, s * 1.6, s * 1.7, lt); ctx.restore(); } else panel(ctx, -s * .8, -s * 1.5, s * 1.6, s * 1.7, '#7CF7FF', { r: s * .1, lw: 0 }); ctx.restore(); }
  if (o.hands === 'controller') { ctx.save(); ctx.translate(CX, by - s * 1.45); panel(ctx, -s * 1.1, -s * .4, s * 2.2, s * .8, '#3A3F5C', { r: s * .4, lw: 7 * U }); for (const [dx, c] of [[.55, '#FF3B5C'], [.75, '#2ED3E6']]) { circle(ctx, s * dx, -s * .05, s * .1); fillStroke(ctx, c, 4 * U); } rrect(ctx, -s * .8, -s * .12, s * .34, s * .1, 3); fillStroke(ctx, '#C9D2DE', 3 * U); ctx.restore(); }
}
