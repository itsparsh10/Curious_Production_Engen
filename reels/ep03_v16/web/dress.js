// =====================================================================================
//  Patch Studio engine v2 · dress: the V12 direction layer (mistakes.txt M30, M16, M37)
//  The engine already had the competitor's graphics (counters, symbols, SFX words, starbursts) but productions never
//  called them. This layer draws them over the finished frame, from data, without touching the shot code.
//  It does nothing unless the episode defines window.DRESS (web/dress_data.js, written by tools/direction_pass.py):
//    DRESS = {
//      symbols: [{t, kind, who, dur}]            FX.symbol over that character's head (sweat, question, exclaim, ...)
//      words:   [{t, text, style, who, hit}]     FX.word beside the head (or upper frame); hit: true adds FX.impactStar
//      auto:    {lines: true, cues: true}        SFX words from LINE_EVENTS (nonverbal / creature lines with a caption)
//                                                and from CUES physical hits (impact, thud, crash, plop, spring, splash)
//      counter: {icon, label, values: [[t, v]...], t0, t1, x, y, align}   UI.counter as a persistent HUD
//    }
//  Placement never covers a face: every element is tested against all face boxes of the frame (from the stage's own
//  review record) and moved; window.__DRESSLOG records what each frame carried (tools/dress_qa.js reads it).
//  Load order: after comp.js (it wraps renderFrame).
// =====================================================================================
var DRESS_ENGINE = window.DRESS_ENGINE = (() => {
  const HIT = { impact: 'BONK!', thud: 'THUD!', crash: 'CRASH!', plop: 'PLOP!', spring: 'BOING!', boing: 'BOING!',
                splash: 'SPLASH!', slam: 'SLAM!', doorSlam: 'SLAM!', stamp: 'STAMP!', crunch: 'CRUNCH!', smash: 'SMASH!' };
  const WSTYLE = ['yellow', 'orange', 'pink', 'blue', 'green'];
  const SYM_DUR = .9, WORD_DUR = 1.0, HIT_DUR = .55;
  let _cache = null;
  // a script line's start: the recording (LINE_EVENTS) or, before recordings exist, the provisional timing (STORY.voiceAt)
  function lineStart(i) {
    if (typeof LINE_EVENTS !== 'undefined') { const L = LINE_EVENTS.find(L => L.i === i); if (L) return L.s; }
    if (typeof STORY !== 'undefined' && STORY.voiceAt) { const v = STORY.voiceAt.find(([j]) => j === i); if (v) return v[1]; }
    return null;
  }
  const timed = e => { if (e.t === undefined && e.line !== undefined) { const t = lineStart(e.line); if (t === null) return null; e = Object.assign({}, e, { t }); } return e; };
  function items() {
    if (_cache) return _cache;
    const D = window.DRESS || {}, auto = D.auto || {};
    const syms = (D.symbols || []).map(timed).filter(Boolean).map(s => Object.assign({ dur: SYM_DUR }, s));
    const words = (D.words || []).map(timed).filter(Boolean).map(w => Object.assign({ dur: WORD_DUR }, w));
    if (auto.lines !== false && typeof LINE_EVENTS !== 'undefined')
      for (const L of LINE_EVENTS) if (L.kind !== 'speech' && L.caption) words.push({ t: L.s, text: L.caption, who: L.who, dur: Math.max(WORD_DUR, Math.min(1.6, L.e - L.s)), auto: 'line' });
    if (auto.cues !== false && typeof CUES !== 'undefined' && Array.isArray(CUES))
      for (const c of CUES) { const k = c[1]; if (HIT[k] && (c[2] ?? 1) >= .4) words.push({ t: c[0], text: HIT[k], hit: true, dur: HIT_DUR + .3, auto: 'cue' }); }
    // one word at a time: drop an auto word that starts inside another word's first 0.45 s
    words.sort((a, b) => a.t - b.t);
    const kept = [];
    for (const w of words) { const p = kept[kept.length - 1]; if (p && w.auto && w.t < p.t + .45) continue; kept.push(w); }
    kept.forEach((w, i) => { w.style = w.style || WSTYLE[i % WSTYLE.length]; w.seed = i + 1; });
    let counter = D.counter || null;
    if (counter && counter.steps) {   // [{line, value}] -> values [[t, v]], from the line (or the first step)
      const v = counter.steps.map(s => [s.t ?? lineStart(s.line), s.value]).filter(([t]) => t !== null).sort((a, b) => a[0] - b[0]);
      const t0 = counter.t0 ?? (counter.from_line !== undefined ? lineStart(counter.from_line) : null) ?? (v.length ? v[0][0] : 0);
      counter = v.length ? Object.assign({}, counter, { t0, values: [[t0, counter.start ?? 0], ...v] }) : null;
    }
    return (_cache = { syms, words: kept, counter });
  }
  const active = (e, t) => t >= e.t && t < e.t + e.dur;
  // heads (screen space) of every character drawn this frame, from the stage's review records
  function heads(recs) {
    const out = [];
    for (const r of recs) for (const c of r.cast || []) {
      if (c.onSet === false || !c.anchor) continue;
      const a = c.anchor, z = (r.cam && r.cam.z) || 1, [x, y] = toView(r.cam, a.headX, a.headY), w = a.headW * z;
      // the whole head with its hair and a margin (graphics placed off this box never touch the face or the hair)
      out.push({ id: c.id, x, y, w, box: { x0: x - w * .68, x1: x + w * .68, y0: y - w * .85, y1: y + w * .6 } });
    }
    return out;
  }
  const over = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  function place(w, h, cands, faces) {
    for (const [x, y] of cands) {
      const b = { x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 };
      if (b.x0 < 30 * U || b.x1 > W - 30 * U || b.y0 < H * .08 || b.y1 > H * .9) continue;
      if (!faces.some(f => over(b, f.box) > 0)) return { x, y, b };
    }
    return null;
  }
  function draw(ctx, t, recs) {
    const I = items();
    const sy = I.syms.filter(e => active(e, t)), wd = I.words.filter(e => active(e, t));
    const log = { t, symbols: 0, words: 0, counter: 0, panels: 0, faceHits: 0 };
    if (!sy.length && !wd.length && !I.counter && !(DRESS.days || DRESS.subscribe || DRESS.cta)) return log;
    const H_ = heads(recs), byId = id => H_.find(h => h.id === id);
    ctx.save(); SCREEN(ctx);
    for (const s of sy) {
      const h = byId(s.who); if (!h || typeof FX === 'undefined' || !FX.symbol) continue;
      FX.symbol(ctx, t, { kind: s.kind, t0: s.t, x: h.x, y: h.y - h.w * .5, s: h.w, dur: s.dur, side: h.x < CX ? 1 : -1, seed: Math.round(s.t * 10) });
      log.symbols++;
    }
    let obst = H_;
    if (typeof window.DRESS_PANELS === 'function') { const pr = window.DRESS_PANELS(ctx, t, H_); log.panels = pr.n; log.faceHits += pr.hits; obst = H_.concat(pr.boxes.map(box => ({ box }))); }
    for (const w of wd) {
      if (typeof FX === 'undefined' || !FX.word) continue;
      const size = (w.hit ? 120 : 110) * U, bw = size * Math.max(3, w.text.length) * .62, bh = size * 1.3, h = w.who && byId(w.who);
      const side = h ? (h.x < CX ? 1 : -1) : 1;
      const cands = h ? [[h.x + side * (h.w * .7 + bw * .55), h.y - h.w * .2], [h.x - side * (h.w * .7 + bw * .55), h.y - h.w * .2],
                         [h.x, h.y - h.w * .9 - bh * .6], [CX + W * .2, H * .2], [CX - W * .2, H * .2], [CX, H * .14]]
                      : [[CX + W * .18, H * .24], [CX - W * .18, H * .24], [CX, H * .16], [CX, H * .32]];
      const p = place(bw, bh, cands, obst); if (!p) continue;
      if (w.hit && FX.impactStar) FX.impactStar(ctx, t, { t0: w.t, x: p.x, y: p.y, r: size * .9, dur: HIT_DUR, seed: w.seed });
      FX.word(ctx, t, { text: w.text, t0: w.t, x: p.x, y: p.y, size, style: w.style, dur: w.dur, burst: !!w.hit, seed: w.seed });
      log.words++;
      if (H_.some(f => over(p.b, f.box) > 0)) log.faceHits++;
    }
    const C = I.counter;
    if (C && typeof UI !== 'undefined' && UI.counter && t >= (C.t0 ?? 0) && t < (C.t1 ?? 1e9)) {
      UI.counter(ctx, t, { icon: C.icon || 'coin', label: C.label, value: C.values, x: C.x ?? W - 40 * U, y: C.y ?? H * .1, align: C.align || 'right', style: C.style || 'pill', gold: C.gold });
      log.counter = 1;
    }
    ctx.restore();
    return log;
  }
  function needsHeads(t) {
    const I = items();
    return I.syms.some(e => active(e, t)) || I.words.some(e => active(e, t));
  }
  return { items, draw, needsHeads, HIT };
})();
if (typeof renderFrame === 'function' && typeof window !== 'undefined' && window.DRESS) {
  const _rfV11 = renderFrame;
  renderFrame = function (f) {
    const t = f / FPS, want = DRESS_ENGINE.needsHeads(t) || !!(DRESS.days || DRESS.subscribe || DRESS.cta);
    window.__DRESS_T = t; if (window.DRESS_HEADS) { DRESS_HEADS.list = []; }
    const own = want && !Array.isArray(window.__REVIEW);
    if (own) window.__REVIEW = [];
    const n0 = Array.isArray(window.__REVIEW) ? window.__REVIEW.length : 0;
    _rfV11(f);
    const recs = Array.isArray(window.__REVIEW) ? window.__REVIEW.slice(n0) : [];
    if (own) window.__REVIEW = null;
    const log = DRESS_ENGINE.draw(out, t, recs);
    (window.__DRESSLOG = window.__DRESSLOG || {})[f] = log;
  };
}
// ---------- camera energy (V12 Phase 3, mistakes.txt M3 / M42) ----------
// DRESS.energy = { push: k, punch: k, minPush: rate, punchMax: mag, hitShake: px }: scales every shot's camera style.
// The competitor pushes ~7 % per shot (ours 3.2-3.7 %) and punches harder (p90 8.1 vs 2.3) on the joke word; our house
// values (stage.js HOUSE push .039 / punch .028) were tuned "readable" and undid the research. Nothing changes without
// DRESS.energy. hitShake adds a decaying camera shake on authored physical hit cues (impact, thud, crash ...).
if (typeof window !== 'undefined' && window.DRESS && DRESS.energy && typeof CAM !== 'undefined' && CAM.style) {
  const E = DRESS.energy, _cs = CAM.style.bind(CAM), PM = E.punchMax ?? .3;
  const beats = () => {          // absolute times of the beats the competitor punches and shakes on
    const kw = typeof CHUNKS !== 'undefined' ? CHUNKS.filter(c => c.key >= 0).map(c => c.s) : [];
    const sfx = DRESS_ENGINE.items().words.map(w => w.t);
    const cue = (typeof CUES !== 'undefined' && Array.isArray(CUES)) ? CUES.filter(c => DRESS_ENGINE.HIT[c[1]] && (c[2] ?? 1) >= .4).map(c => c[0]) : [];
    return { punch: [...kw, ...sfx], shake: [...sfx, ...cue] };
  };
  let _B = null;
  CAM.style = (cam, lt, st = {}) => {
    const s = Object.assign({}, st), B = _B || (_B = beats());
    if (s.push !== false) { const p = (s.push ?? HOUSE.push) * (E.push ?? 1); s.push = p >= 0 ? Math.max(E.minPush ?? 0, p) : p; }
    if (E.pushMax) s.pushMax = Math.min(s.pushMax ?? Infinity, E.pushMax);   // a long hold must not crop the face
    if (E.float) s.float = true;
    if (Array.isArray(s.punches)) s.punches = s.punches.map(p => Array.isArray(p) ? [p[0], Math.min(PM, p[1] * (E.punch ?? 1))] : [p, Math.min(PM, (st.punchMag ?? HOUSE.punch) * (E.punch ?? 1))]);
    if (s.impact !== undefined) s.impactMag = Math.min(PM * 1.4, (s.impactMag || .12) * (E.punch ?? 1));
    const T = typeof window.__DRESS_T === 'number' ? window.__DRESS_T : null;
    if (T !== null && E.wordPunch) {
      const off = T - lt, add = B.punch.map(b => b - off).filter(x => x > -.6 && x <= lt + .01).map(x => [x, E.wordPunch]);
      if (add.length) s.punches = (Array.isArray(s.punches) ? s.punches : []).concat(add);
    }
    let c = _cs(cam, lt, s);
    // slow pan drift per shot (the competitor pans on 21-36 % of shots and drifts ~1.2 % of the frame per second)
    if (E.drift && T !== null) { const sh = Math.floor((T - lt) * 7.3), dx = (sh % 2 ? 1 : -1) * E.drift * W * Math.min(lt, 3); c = Object.assign({}, c, { x: c.x + dx / c.z }); }
    if (T !== null && E.hitShake) {
      const d = B.shake.map(h => T - h).filter(d => d >= 0 && d < .35)[0];
      if (d !== undefined) { const [sx, sy] = CAM.shake(d, 0, E.hitShake * U); c = Object.assign({}, c, { x: c.x + sx / c.z, y: c.y + sy / c.z }); }
    }
    return c;
  };
}
// ---------- life layer + big-beat faces (V12 Phase 3.1-3.3, mistakes.txt M1 / M2) ----------
// DRESS.life = { k: 1, arms: true }: every visible character is never still (L1 rule 6: "always give a held framing
//   life: push drift, lip sync, a head tilt per sentence"): a slow head drift and breathing nod, a head tilt that
//   changes with each line while speaking, eye darts when no look target is set, a small weight-shift lean and, when
//   the hands hold nothing, a small arm sway. Feet stay planted (stance comes from the clip, the lean pivots on it);
//   held props follow the hands because the props read the same evaluated pose.
// DRESS.extremes = [{line | t, dur, who, face}]: on a big beat the face SNAPS to an extreme state and holds (no
//   in-between: S2 rule 7; S4 0:11.1, 0:23.2), built from the rig's own face parts (EXTREME below).
var DRESS_EXTREME = window.DRESS_EXTREME = {
  jawdrop:  { eyes: 'wide', brows: 'raise', mouth: 'yell', sweat: true },
  scream:   { eyes: 'wide', brows: 'worried', mouth: 'wail', sweat: true, tears: 'well' },
  rage:     { eyes: 'open', brows: 'down', mouth: 'teeth', redface: true, anger: true, lid: 'angry', lidK: .9 },
  greed:    { eyes: 'star', brows: 'down', mouth: 'grin', lid: 'angry', lidK: .45 },
  lovestruck: { eyes: 'heart', brows: 'up', mouth: 'laugh' },
  starstruck: { eyes: 'star', brows: 'up', mouth: 'laugh' },
  busted:   { eyes: 'wide', brows: 'worried', mouth: 'wavy', sweat: true, redface: true },
  smugmax:  { eyes: 'half', brows: 'raise1', mouth: 'smirk', lid: 'angry', lidK: .5 },
};
if (typeof window !== 'undefined' && window.DRESS && (DRESS.life || DRESS.extremes) && typeof ACT !== 'undefined' && ACT.eval) {
  const LF = DRESS.life || null, _ev = ACT.eval;
  const _h = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 9973; return h / 9973 * 50; };
  const n1 = (x, s) => (typeof fbm1 === 'function' ? fbm1(x, s) : Math.sin(x * 1.7 + s) * .6 + Math.sin(x * .63 + s * 2.1) * .4);
  let _X = null;
  const extremes = () => _X || (_X = (DRESS.extremes || []).map(e => {
    let t = e.t; if (t === undefined && e.line !== undefined) {
      if (typeof LINE_EVENTS !== 'undefined') { const L = LINE_EVENTS.find(L => L.i === e.line); if (L) t = L.s; }
      if (t === undefined && typeof STORY !== 'undefined' && STORY.voiceAt) { const v = STORY.voiceAt.find(([j]) => j === e.line); if (v) t = v[1]; }
    }
    return t === undefined ? null : Object.assign({}, e, { t, dur: e.dur ?? 1.1 });
  }).filter(Boolean));
  // the line being spoken by this character at t (for the per-sentence head tilt)
  const lineOf = (id, t) => typeof LINE_EVENTS !== 'undefined' ? LINE_EVENTS.find(L => L.who === id && t >= L.s && t < L.e) : null;
  ACT.eval = function (spec, lt, t = lt, others = {}) {
    const R = _ev(spec, lt, t, others);
    if (!spec || spec.id === 'button' || spec.life === false) return R;
    const o = R.opts, sd = spec.seed ?? _h(spec.id);
    if (LF) {
      const k = LF.k ?? 1;
      o.headTilt = (o.headTilt || 0) + k * .045 * n1(t * .55, sd);
      o.headNod = (o.headNod || 0) + k * .022 * Math.sin(t * 2.0 + sd);          // breathing
      const L = lineOf(spec.id, t);
      if (L) o.headTilt += k * .07 * (((L.i * 7 + 3) % 5) / 2 - 1);               // a new tilt for each line spoken
      o.lean = (o.lean || 0) + k * .014 * n1(t * .4, sd + 3);                     // weight shift
      if (!o.look) {                                                              // eye darts every ~0.9-1.6 s
        const seg = Math.floor(t / 1.2 + sd), r = Math.sin(seg * 12.9898 + sd) * 43758.5453, rr = r - Math.floor(r);
        if (rr > .45) o.look = [(rr - .7) * 1.4, (Math.sin(seg * 4.1 + sd) * .25)];
      }
      if (LF.arms !== false && o.pose && !spec.hold && !o.pose.sit && !o.pose.front) {
        const P = Object.assign({}, o.pose), a = k * .05;
        if (Math.abs(P.aL ?? 0) < .6) P.aL = (P.aL ?? 0) + a * n1(t * .8, sd + 5);
        if (Math.abs(P.aR ?? 0) < .6) P.aR = (P.aR ?? 0) + a * n1(t * .8, sd + 9);
        o.pose = P;
      }
    }
    for (const e of extremes()) if (e.who === spec.id && t >= e.t && t < e.t + e.dur && DRESS_EXTREME[e.face]) { o.face = DRESS_EXTREME[e.face]; break; }
    return R;
  };
}
// ---------- Phase 4-5: pace reframes, hook cuts, day cards, mid-roll subscribe, comment CTA ----------
// DRESS.reframes = { every: 0.85, minShot: 1.3, close: 1.38, hook: { until: 3, every: 0.7, close: 1.55 } }
//   In-set reframes (L1 rule 5: "replace cuts with in-set reframes"; S5 0:00-0:02.6 four cuts in 2 s): a long shot is
//   cut into wide / close segments of the same set-up, the close one aimed at the speaker's face (never closer than a
//   face 0.72 of the frame width). The hook window gets denser cuts so >= 3 cuts land in the first 3 s.
// DRESS.days = [{line | t, day, title, sub}]          UI.dayCard on the spoken "Day N" (S1 0:10.9, S5 0:09.3)
// DRESS.subscribe = {line | t, dur, label, done}       UI.subscribeGag inside the story at 54-66 % (S1 0:35.1, S2 0:33.7)
// DRESS.cta = {line | t, dur, word, comments}          UI.commentSheet with the keyword typing in (S1 0:53.0, S5 0:47.4)
var DRESS_HEADS = window.DRESS_HEADS = { list: [], byId: {} };
if (typeof window !== 'undefined' && window.DRESS && typeof ACT !== 'undefined' && ACT.eval) {
  const _ev2 = ACT.eval;
  ACT.eval = function (spec, lt, t = lt, others = {}) {
    const R = _ev2(spec, lt, t, others);
    // only the evaluation for the frame being drawn (props and camera locks also evaluate actors at other times)
    if (spec && spec.id !== 'button' && R.anchor && R.anchor.headW && typeof window.__DRESS_T === 'number' && Math.abs(t - window.__DRESS_T) < 1e-3) {
      DRESS_HEADS.byId[spec.id] = R.anchor; if (!DRESS_HEADS.list.includes(spec.id)) DRESS_HEADS.list.push(spec.id);
    }
    return R;
  };
}
(function () {
  if (typeof window === 'undefined' || !window.DRESS) return;
  const D = DRESS, at = e => {
    if (e.t !== undefined) return e.t;
    if (typeof LINE_EVENTS !== 'undefined') { const L = LINE_EVENTS.find(L => L.i === e.line); if (L) return L.s; }
    if (typeof STORY !== 'undefined' && STORY.voiceAt) { const v = STORY.voiceAt.find(([j]) => j === e.line); if (v) return v[1]; }
    return null;
  };
  // ---- reframe segments, built once from the shot list
  let RF = null;
  const reframes = () => {
    if (RF) return RF; RF = [];
    const C = D.reframes; if (!C || typeof _SH === 'undefined') return RF;
    const rwAt = EP.rewind ? EP.rewind.at : Infinity;
    for (const s of _SH) {
      const a = s.start, b = Math.min(s.end, rwAt);
      if (b - a < (C.minShot ?? 1.3) && !(C.hook && a < (C.hook.until ?? 3))) continue;
      const inHook = C.hook && a < (C.hook.until ?? 3);
      const ev = inHook ? (C.hook.every ?? .7) : (C.every ?? .85), close = inHook ? (C.hook.close ?? 1.55) : (C.close ?? 1.38);
      if (!Number.isFinite(ev) || ev < 1 / FPS) throw new RangeError("dress.reframes.every must be at least one frame");
      const n = Math.max(1, Math.round((b - a) / ev)); if (n < 2) continue;
      for (let j = 1; j < n; j += 2) RF.push({ t0: a + (b - a) * j / n, t1: a + (b - a) * (j + 1) / n, k: close });
    }
    return RF;
  };
  window.DRESS_REFRAMES = reframes;
  const speakerAt = t => typeof LINE_EVENTS !== 'undefined' ? (LINE_EVENTS.find(L => t >= L.s && t < L.e && L.kind === 'speech') || {}).who : null;
  if (D.reframes && typeof CAM !== 'undefined' && CAM.style) {
    const _cs2 = CAM.style;
    CAM.style = (cam, lt, st = {}) => {
      let c = _cs2(cam, lt, st);
      const T = window.__DRESS_T; if (typeof T !== 'number') return c;
      const r = reframes().find(r => T >= r.t0 && T < r.t1); if (!r) return c;
      const sp = speakerAt(T), id = sp && DRESS_HEADS.byId[sp] && DRESS_HEADS.list.includes(sp) ? sp : DRESS_HEADS.list[0];
      const h = id && DRESS_HEADS.byId[id]; if (!h) return c;
      // a close-up, never a crop: the face is at most half the frame width (a third in 16:9), the head top keeps
      // ~10 % headroom, and a shot that is already close is left alone
      const z0 = c.z || 1, k = Math.min(r.k, (FORMAT === 'long' ? .3 : .5) * W / Math.max(1, h.headW * z0));
      if (k < 1.15) return c;
      const z = z0 * k;
      return Object.assign({}, c, { z, x: h.headX, y: h.headY + (FORMAT === 'long' ? .12 : .17) * H / z, focX: undefined, focY: undefined });
    };
  }
  // ---- day cards, subscribe gag, comment CTA (screen space, after captions; placed off the faces)
  const panels = () => {
    const out = [];
    for (const d of D.days || []) { const t0 = at(d); if (t0 !== null) out.push({ kind: 'day', t0, dur: d.dur ?? 1.2, o: d }); }
    if (D.subscribe) { const t0 = at(D.subscribe); if (t0 !== null) out.push({ kind: 'sub', t0, dur: D.subscribe.dur ?? 2.6, o: D.subscribe }); }
    if (D.cta) { const t0 = at(D.cta); if (t0 !== null) out.push({ kind: 'cta', t0, dur: D.cta.dur ?? 3.0, o: D.cta }); }
    return out;
  };
  let PN = null;
  window.DRESS_PANELS = (ctx, t, faces) => {
    PN = PN || panels(); let n = 0, hits = 0; const boxes = [];
    const over = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)) > 0;
    for (const p of PN) {
      const lt = t - p.t0; if (lt < 0 || lt >= p.dur || typeof UI === 'undefined') continue;
      const ys = FORMAT === 'long' ? [.2, .78] : [.17, .3, .72];
      if (p.kind === 'day' && UI.dayCard) {
        const bounds = y => ({ x0: CX - W * .36, x1: CX + W * .36, y0: y - H * .08, y1: y + H * .08 });
        const y = ys.map(k => k * H).find(y => !faces.some(f => over(bounds(y), f.box))) ?? ys[0] * H;
        if (faces.some(f => over(bounds(y), f.box))) hits++;
        UI.dayCard(ctx, lt, Object.assign({ day: p.o.day, title: p.o.title || 'DAY', x: CX, y, style: FORMAT === 'long' ? 'plate' : 'brush' }, p.o.sub ? { sub: p.o.sub } : {})); n++;
        boxes.push(bounds(y));
      } else if (p.kind === 'sub' && UI.subscribeGag) {
        const w = W * (FORMAT === 'long' ? .3 : .62), h = H * (FORMAT === 'long' ? .11 : .075);
        const y = ys.map(k => k * H).find(y => !faces.some(f => over({ x0: CX - w / 2, x1: CX + w / 2, y0: y - h / 2, y1: y + h / 2 }, f.box))) ?? ys[0] * H;
        UI.subscribeGag(ctx, lt, { x: CX - w / 2, y: y - h / 2, w, h, label: p.o.label || 'SUBSCRIBE', done: p.o.done || 'SUBSCRIBED', press: p.o.press ?? .7 }); n++;
        boxes.push({ x0: CX - w / 2 - 40 * U, x1: CX + w / 2 + 80 * U, y0: y - h / 2 - 40 * U, y1: y + h / 2 + 40 * U });
        if (faces.some(f => over({ x0: CX - w / 2, x1: CX + w / 2, y0: y - h / 2, y1: y + h / 2 }, f.box))) hits++;
      } else if (p.kind === 'cta' && UI.commentSheet) {
        const w = W * (FORMAT === 'long' ? .36 : .8), h = H * (FORMAT === 'long' ? .5 : .26), x = FORMAT === 'long' ? W * .6 : CX - w / 2, y = H * .05;
        UI.commentSheet(ctx, lt, { x, y, w, h, comments: p.o.comments || [{ user: '@MinaBee', text: 'share the snacks!', likes: 1200 }, { user: '@PatchPlays', text: 'the sandwich walked lol', likes: 860 }],
                                 typing: { user: '@You', text: p.o.word || 'SNACK', t0: .6, cps: 8 } }); n++;
        boxes.push({ x0: x, x1: x + w, y0: y, y1: y + h });
        if (faces.some(f => over({ x0: x, x1: x + w, y0: y, y1: y + h }, f.box))) hits++;
      }
    }
    return { n, hits, boxes };
  };
})();
