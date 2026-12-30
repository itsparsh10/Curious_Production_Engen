// =====================================================================================
//  CAMDIR (v10.2): the camera director. Picks and fits a shot from the story purpose instead of a fixed size.
//  Loaded after direct.js, before stage.js. Everything is pure (a camera is computed from the planned actor timeline).
//
//  CAMDIR.shot(intent, o) -> a locked CAM.base({ x, y, z }) for one shot
//    intent: 'establish' | 'action' | 'walk' | 'comedy' | 'dialogue' | 'emotion' | 'reaction' | 'insert' | 'twoShot'
//            | 'foot' | 'pov' (the target sizes per format are in CAMDIR.SIZE; see SKILL.md "Camera director")
//    o: { actors: [spec...], t0, t1 (actor time window the shot covers: the SWEPT bounds of the movement are
//         framed, not one pose), points: [[x, y], ...] (world points that must stay in frame: destination, object),
//         at: [x, y] + size (insert / foot: the world point and its size in px), lead: +1 | -1 (look room on that
//         side), side: 'left' | 'right' (thirds), headroom, angle: 'high' | 'low', zMul }
//  CAMDIR.move(a, b, lt, t0, t1, ease)   interpolate two cameras (push-in, pull-back, reveal), eased, no overshoot
//  CAMDIR.track(spec, lt, o)             a following camera: the actor's root averaged over a short window (lag)
//  CAMDIR.shake(cam, lt, t0, amp, dur)   a controlled impact shake (decays in dur)
//  A scene with lockCam: true is a diagnostic lock: no float, no push, no punch, no cut-in, no shake, no style.
// =====================================================================================
const CAMDIR = (() => {
  const D = {};
  const LONG = FORMAT === 'long';
  // character height as a share of the frame height (portrait ranges from the v10.2 brief; landscape is taller in
  // frame for the same size because the frame is shorter)
  D.SIZE = LONG
    ? { establish: .42, action: .55, walk: .62, comedy: .62, dialogue: .78, twoShot: .72, emotion: 1.35, reaction: 1.2 }
    : { establish: .32, action: .45, walk: .55, comedy: .55, dialogue: .7, twoShot: .6, emotion: 1.0, reaction: .9 };
  // where the feet sit (share of the frame height) for full-body sizes, and the eye line for close sizes
  D.FLOOR = LONG ? .9 : .84;
  const metrics = a => CP.metrics(a.id, a.s);
  // look-ahead evaluations (the swept bounds, the tracking window) must not log gaze records for the frame being
  // traced: they carry other times and read as eye / head timing errors in motion_qa (v10.2, T1 "notice")
  const _ev = (spec, t, t2) => { const W_ = typeof window !== 'undefined' ? window : {}, g = W_.__GAZE; W_.__GAZE = null; try { return ACT.eval(spec, t, t2); } finally { W_.__GAZE = g; } };
  const boxOf = (spec, lt) => {
    const e = _ev(spec, lt, lt), m = metrics(spec), hw = (CP.halfWidth ? CP.halfWidth(spec.id, spec.s, e.opts.pose) : m.tW) * 1.05;
    return { x0: e.opts.x - hw, x1: e.opts.x + hw, top: e.opts.y - m.totalH * (1 - (e.opts.squash || 0)), feet: e.opts.y, headY: e.anchor.headY, headW: e.anchor.headW, x: e.opts.x, H: m.totalH };
  };
  D.bounds = (actors, t0 = 0, t1 = t0, step = .1) => {
    let B = null;
    for (const a of actors) for (let frame=0, n=Math.ceil(Math.max(0,t1-t0)/Math.min(step,1/FPS));frame<=n;frame++) {
      const t=n?t0+(t1-t0)*frame/n:t0;
      const b = boxOf(a, t);
      if (!B) B = Object.assign({}, b, { H: b.H, n: 1 }); else { B.x0 = Math.min(B.x0, b.x0); B.x1 = Math.max(B.x1, b.x1); B.top = Math.min(B.top, b.top); B.feet = Math.max(B.feet, b.feet); B.H = Math.max(B.H, b.H); B.headY = Math.min(B.headY, b.headY); B.headW = Math.max(B.headW, b.headW); }
    }
    return B;
  };
  D.shot = (intent, o = {}) => {
    const actors = o.actors || [];
    if (intent === 'insert' || intent === 'foot') {
      // o.prop: frame a prop by its real drawn box (PROPS.bbox); o.at + o.size: a world point and the size to show
      if (o.prop && typeof PROPS !== 'undefined') { const b = PROPS.bbox(o.prop); o = Object.assign({}, o, { at: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], size: o.size || Math.max(b[2] - b[0], (b[3] - b[1]) * (LONG ? 1.6 : .6)) }); }
      const [x, y] = o.at, sz = o.size || 120 * U, frac = o.frac ?? (intent === 'foot' ? (LONG ? .4 : .62) : (LONG ? .34 : .5));
      const cam = CAM.base({ x: x + (o.dx || 0), y: y + (o.dy || 0), z: (LONG ? H : W) * frac / sz }); cam._intent = intent; return cam;

    }
    const B = D.bounds(actors, o.t0 ?? 0, o.t1 ?? (o.t0 ?? 0));
    for (const p of o.points || []) { B.x0 = Math.min(B.x0, p[0] - 40 * U); B.x1 = Math.max(B.x1, p[0] + 40 * U); B.top = Math.min(B.top, p[1] - 60 * U); B.feet = Math.max(B.feet, p[1]); }
    const frac = (o.frac ?? D.SIZE[intent] ?? .55);
    let z = H * frac / B.H * (o.zMul || 1);
    const close = frac >= .85;
    // full-body sizes: everything (the swept action, the points) must fit with a margin
    const mx = LONG ? .08 : .07, wNeed = (B.x1 - B.x0) / (W * (1 - 2 * mx));
    if (!close) { z = Math.min(z, 1 / wNeed); z = Math.min(z, H * (D.FLOOR - .06) / Math.max(1, B.feet - B.top + 30 * U)); }
    // Budget the full zoom stack in screen space. An insert is handled separately above.
    const portraitClose=!LONG && close && actors.length===1 && !o.allowExtreme;
    if(portraitClose) z=Math.min(z,W*(intent==='reaction'?.366:.412)/B.headW);
    let cx = (B.x0 + B.x1) / 2, cy;
    if (close) {
      // close sizes frame on the eye line (no feet): eyes at 38 % (portrait) / 40 % (landscape) of the height
      const eye = B.headY + B.headW * .05;
      cy = eye + (.5 - (LONG ? .4 : .36)) * H / z;
      if (actors.length === 1) cx = boxOf(actors[0], o.t0 ?? 0).x;
    } else cy = B.feet - (D.FLOOR - .5) * H / z;
    // In a portrait pair, place the eye line above subtitles even when width limits scale.
    if (!LONG && intent==='twoShot') cy=Math.max(cy,B.headY+.105*H/z);
    // look room / thirds
    if (o.lead) cx += o.lead * W * (LONG ? .075 : .032) / z;
    if (o.side) cx += (o.side === 'left' ? 1 : -1) * W * (LONG ? .17 : .12) / z;
    let cam = CAM.base({ x: cx + (o.dx || 0), y: cy + (o.dy || 0), z });
    if (o.angle) cam = CAM.angle(cam, o.angle, o.angleK ?? 1);
    cam._intent = intent;
    if(close && actors.length===1 && !o.points && o.single!==false) cam._subject=actors[0].id;
    if(portraitClose) cam._ceiling=.46*W/B.headW;
    return cam;
  };
  const EASE2 = { inOut: k => k * k * (3 - 2 * k), out: k => 1 - (1 - k) * (1 - k), in: k => k * k, fast: k => 1 - Math.pow(1 - k, 3) };
  D.move = (a, b, lt, t0, t1, ease = 'inOut') => { const k = EASE2[ease](clamp((lt - t0) / Math.max(1e-3, t1 - t0))); return Object.assign({}, a, { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: a.z * Math.pow(b.z / a.z, k) }); };
  D.track = (spec, lt, o = {}) => {
    const lag = o.lag ?? .25, n = 8; let s = 0, sy = 0;
    for (let k = 0; k <= n; k++) { const e = _ev(spec, Math.max(0, lt - lag * k / n), lt); s += e.opts.x; sy += e.opts.y; }
    const x = s / (n + 1), y = sy / (n + 1), m = metrics(spec), z = o.z ?? H * (o.frac ?? D.SIZE.walk) / m.totalH;
    return CAM.base({ x: x + (o.lead ?? 0) * W * .08 / z + (o.dx || 0), y: y - (D.FLOOR - .5) * H / z + (o.dy || 0), z });
  };
  D.shake = (cam, lt, t0, amp = 14 * U, dur = .25) => withShake(cam, CAM.shake(lt, t0, amp, dur));
  return D;
})();
window.CAMDIR = CAMDIR;
// =====================================================================================
//  BLOCK (v10.2): a scene of several shots on ONE timeline. The actors, props and environment of a block are built
//  once; every shot of the block evaluates them at the block's own time, so a cut never resets a pose, a prop or a
//  face, and an action that crosses a cut keeps its phase (cut on action). Lines are placed where the scene needs
//  them (STORY.voiceAt -> tools/voice_place.py), authored sound cues ride the block's clock.
//    BLOCK(id, name, dur, a => ({ shots: [[s0, s1, (tl, sl) => sceneOptions, { sub, tr, long: 'merge' }]],
//                                  lines: [[line, offset]], cues: [[offset, sfx, gain]] }))
//  { long: 'merge' }: in 16:9 that shot is not cut to (the previous camera holds over it).
//  Inserts (a camera from CAMDIR.shot('insert' | 'foot')) put the caption in the bottom band, off the object.
// =====================================================================================
const STORY = { T: 0, shots: [], suite: [], voiceAt: [], cues: [] };
function BLOCK(id, name, dur, build) {
  const a = STORY.T; STORY.T += dur;
  const B = build(a), e = { id, name, shots: [] }, LONGF = FORMAT === 'long';
  const list = [];
  for (const sh of B.shots) { const so = sh[3] || {}; if (LONGF && so.long === 'merge' && list.length) list[list.length - 1][1] = sh[1]; else if (!(LONGF && so.long === 'skip') && !(!LONGF && so.short === 'skip')) list.push(sh.slice()); }
  // Optional insert coverage keeps the block's original actor, prop and camera clocks.
  for (const [start,end,view,label] of B.coverage||[]) {
    const j=list.findIndex(([lo,hi])=>start>=lo && end<=hi && end>start);
    if(j<0)throw Error(id+' invalid coverage '+label);
    const [lo,hi,source,meta]=list[j], parts=[];
    if(start>lo)parts.push([lo,start,source,meta]);
    parts.push([start,end,(tl)=>{const o=source(tl,tl-lo);return {...o,...view(tl,o)}},{sub:label}]);
    if(end<hi)parts.push([end,hi,(tl)=>source(tl,tl-lo),meta]);
    list.splice(j,1,...parts);
  }
  for (const [s0, s1, fn, so = {}] of list) {
    STORY.shots.push(shot(a + s0, a + s1, (ctx, lt, t) => {
      const o = fn(t - a, lt);
      const ins = o.cam && (o.cam._intent === 'insert' || o.cam._intent === 'foot');
      const speech=['emotion','reaction','dialogue','twoShot'].includes(o.cam?._intent);
      if(B.direct && !o.lockCam && speech){
        if(o.cam._subject && EP.cleanSingles && o.single!==false){
          o.single=o.cam._subject;
          o.focus=o.single;
        }
        const progress=smooth(clamp(lt/Math.max(.1,s1-s0)));
        const push=LONGF?Math.min(.046,.018*(s1-s0)):Math.min(.042,.029*(s1-s0));
        o.cam={...o.cam,z:Math.min(o.cam._ceiling||Infinity,o.cam.z*(1+push*progress))};
        if(!o.keyLight)o.keyLight={k:1+.22*progress};
      }
      const fx = Object.assign({ autoPunch: !!(B.direct && speech && (!LONGF || so.accent || o.cam._intent==='emotion' || o.cam._intent==='reaction')) }, ins ? { capY: H * (LONGF ? .88 : .86) } : {}, o.fx || {});
      return SCENE(ctx, t - a, t, Object.assign({ style: { push: 0, float: false }, cutIn: 0 }, o, { fx }));
    }, Object.assign({ tr: 'cut' }, so)));
    e.shots.push({ sub: so.sub || '', t0: a + s0, t1: a + s1 });
  }
  for (const [i, off] of B.lines || []) STORY.voiceAt.push([i, a + off]);
  for (const [off, name, g] of B.cues || []) STORY.cues.push([a + off, name, g]);
  STORY.suite.push(e);
  return a;
}
// a word's start in block time (null before the alignment exists)
const WORD_IN = (i, word, a) => { try { const w = _WORDS.find(w => w.line === i && w.w.replace(/[^A-Za-z]/g, '').toUpperCase() === word); if (w) return w.s - a; } catch (e) { } return null; };
