// =====================================================================================
//  Compositor + production layer: SCENE (one call per shot), shot list, transitions,
//  house camera style (push / settle / punch on words), captions, rewind loop, HUD, sound cues.
//  shots.js defines:  const SHOTS = [ shot(t0, t1, (ctx, lt, t) => SCENE(ctx, lt, t, {...}), { tr: 'whip' }) , ... ]
//  optional:          const CUES = [[t, 'sfx', gain]], HUD(ctx, t), CAPTION_STYLE = {...}, MUSIC = [[t, mood]]
//  episode.js:        const EPISODE = { format, title, speakers: { lineIndex: 'mom' }, rewind: { at, dur } }
//
//  House numbers (analysis/tools/study.py over 14 reference videos):
//    shorts  median shot .81 s, 57 cuts/min, punches 36/min of +2.8 % easing back in ~4 frames,
//            slow push-in 3.9 %/s, settles on ~12 % of shots (entries), captions 1-3 words,
//            changing every .36-.64 s, centred at 64.5 % of the height, 150 wpm, -14 LUFS
//    long    median shot 1.6 s, 25 cuts/min, punches 12/min, push 2 %/s, captions at ~70 %, 130 wpm
// =====================================================================================
const canvas = document.getElementById('c'); canvas.width = W; canvas.height = H;
const out = canvas.getContext('2d');
const _mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
const bufA = _mk(), actx = bufA.getContext('2d'), bufB = _mk(), bctx2 = bufB.getContext('2d'), bufT = _mk(), tctx = bufT.getContext('2d');

// ---------- shot list (from shots.js) ----------
const _SH = typeof SHOTS !== 'undefined' ? SHOTS : [];
_SH.sort((a, b) => a.start - b.start);
for (let i = 0; i < _SH.length - 1; i++) _SH[i].end = _SH[i + 1].start;     // no gaps, no overlaps
for (let i = _SH.length - 2; i >= 0; i--) if (_SH[i].end - _SH[i].start < .5 / FPS) { console.log('dropped zero-length shot at', _SH[i].start.toFixed(2)); _SH.splice(i, 1); for (let j = 0; j < _SH.length - 1; j++) _SH[j].end = _SH[j + 1].start; }
// A placed track is already padded to the picture. Feeding that padding back would lengthen each build.
const PICTURE_END = Math.max(_SH.length ? _SH[_SH.length - 1].end : 1, EP.rewind ? EP.rewind.at + EP.rewind.dur : 0);
const DUR = EP.voicePlace && window.VOICE_AT?.length ? PICTURE_END : Math.max(PICTURE_END,(typeof VO_DUR !== 'undefined'?VO_DUR:0)+.4);
if (_SH.length) _SH[_SH.length - 1].end = DUR;
const TOTAL_FRAMES = Math.round(DUR * FPS);

// ---------- captions ----------
// CAPTION_STYLE = { y, size, font, maxWords, maxChars, colors: { word: '#hex' }, upper: [words], auto: true }
const CAPCFG = Object.assign({ y: HOUSE.capY * H, size: HOUSE.capSize * U, font: TITLE, weight: 400, maxWords: HOUSE.maxWords, maxChars: HOUSE.maxChars, colors: {}, upper: [], auto: true },
  typeof CAPTION_STYLE !== 'undefined' ? CAPTION_STYLE : {});
// meaning colours (study notes S5-S8, L1-L6): one keyword per chunk
const CAPCOL = { family: '#FF7EB6', reward: '#4CEB7A', stakes: '#FFD23F', rule: '#B98CFF', number: '#5CE1FF', danger: '#FF4D4D', game: '#4CEB7A' };
const _CAPAUTO = {
  family: ['mom', 'dad', 'mommy', 'daddy', 'sister', 'brother', 'grandma', 'grandpa', 'nana', 'pops', 'baby', 'family', 'mina', 'pip', 'bean'],
  reward: ['robux', 'coins', 'coin', 'gold', 'rich', 'free', 'win', 'won', 'million', 'reward', 'prize', 'cash', 'money', 'legendary', 'mythic'],
  stakes: ['forever', 'never', 'everyone', 'everything', 'last', 'only', 'real', 'secret', 'trapped', 'banned', 'gone'],
  danger: ['lava', 'danger', 'fire', 'die', 'dead', 'run', 'hacker', 'hacked', 'monster', 'trap', 'deleted', 'boom'],
  rule: ['rule', 'rules', 'bedtime', 'homework', 'sleep', 'teacher', 'school', 'grounded'],
  game: ['roblox', 'obby', 'server', 'game', 'level', 'admin', 'spawn', 'respawn'],
};
const _capKind = w => { if (/^\d|^[$×x]\d/.test(w)) return 'number'; for (const k in _CAPAUTO) if (_CAPAUTO[k].includes(w)) return k; return null; };
const CHUNKS = (() => {
  const ch = []; let cur = null;
  // V11: event tokens of nonverbal / creature / sound lines (nocap, written by tools/voice_ingest.py) never become
  // spoken captions; LINE(i) still finds them for timing
  const _CW = _WORDS.filter(w => !w.nocap);
  _CW.forEach((w, i) => {
    const prev = _CW[i - 1];
    const brk = !cur || cur.words.length >= CAPCFG.maxWords || (cur.text + ' ' + w.w).length > CAPCFG.maxChars ||
      /[.,?!]$/.test(prev ? prev.w : '') || (prev && prev.line !== w.line) || (/\d/.test(w.w) && cur.words.length) || (prev && w.s - prev.e > .35);
    if (brk) { cur = { words: [w], text: w.w, s: w.s, e: w.e, line: w.line }; ch.push(cur); } else { cur.words.push(w); cur.text += ' ' + w.w; cur.e = w.e; }
  });
  ch.forEach((c, i) => {
    const n = ch[i + 1]; c.e = n && n.s - c.e < .6 ? n.s : Math.min(n?.s??Infinity, c.e + (FORMAT==='short'?.43:.36));
    c.col = null; c.key = -1;
    c.words.forEach((w, j) => {
      const k = _norm(w.w);
      if (CAPCFG.colors[k]) { c.col = CAPCFG.colors[k]; c.key = j; }
      else if (CAPCFG.auto && c.key < 0) { const kind = _capKind(k); if (kind) { c.col = CAPCOL[kind]; c.key = j; } }
    });
    // speaker colour for dialogue lines (EPISODE.speakerColors: { mom: '#FF7EB6' })
    if (c.key < 0 && EP.speakers && EP.speakers[c.line] && EP.speakerColors && EP.speakerColors[EP.speakers[c.line]]) { c.col = EP.speakerColors[EP.speakers[c.line]]; c.key = c.words.length - 1; }
    c.show = c.words.map(w => { const clean = w.w.replace(/^['"‘“]+|['"’”]+$/g, ''); return CAPCFG.upper.includes(_norm(clean)) ? clean.toUpperCase() : clean; });
  });
  return ch;
})();
// punch-in times: the start of every chunk that has a coloured keyword, plus every 3rd chunk
function _wordPunches(t0, t1) { return CHUNKS.filter((c, i) => c.s >= t0 && c.s < t1 && (c.key >= 0 || i % 3 === 0)).map(c => c.s); }
// A speaker tint marks every phrase. It is not an instruction to zoom on every phrase.
function _cameraBeats(start,end){
  const beats=_wordPunches(start,end);
  if(FORMAT!=='long' || !EP.speakerColors || beats.length<2)return beats;
  const held=beats.filter(t=>t-start>.14 && end-t>.16);
  return [held.length?held[held.length-1]:beats[0]];
}
function drawCaption(ctx, t, fx) {
  if (fx.capHide || EP.captions === false) return;       // v10.2: EPISODE.captions = false renders a clean picture
  const c = CHUNKS.find(c => t >= c.s && t < c.e); if (!c) return;
  // pop: a soft three-frame swell. (A .6x start read as a tiny second caption flashing on every cut.)
  const f = (t - c.s) * FPS, sc = f < 1 ? .88 : f < 2 ? 1.07 : f < 3 ? 1.02 : 1;
  const y = fx.capY ?? CAPCFG.y, x = fx.capX ?? CX, size = CAPCFG.size;
  ctx.save(); SCREEN(ctx); ctx.translate(x, y); ctx.scale(sc, sc);
  ctx.font = `${CAPCFG.weight} ${size}px "${CAPCFG.font}"`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const sp = ctx.measureText(' ').width, ws = c.show.map(s => ctx.measureText(s).width);
  const tw = ws.reduce((a, b) => a + b, 0) + sp * (ws.length - 1), fit = Math.min(1, (W * (FORMAT === 'long' ? .7 : .88)) / tw);
  ctx.scale(fit, fit);
  let xx = -tw / 2;
  c.show.forEach((s, j) => {
    const col = j === c.key ? c.col : '#FFFFFF';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * .3; ctx.strokeStyle = 'rgba(20,10,25,.45)'; ctx.strokeText(s, xx, size * .1);       // drop shadow
    ctx.lineWidth = size * .22; ctx.strokeStyle = '#1A1020'; ctx.strokeText(s, xx, 0);
    ctx.fillStyle = col; ctx.fillText(s, xx, 0);
    xx += ws[j] + sp;
  });
  ctx.restore();
}

// ---------- transitions ----------
function _renderShot(ctx, i, t) {
  const s = _SH[i];
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  // house settle on ~12 % (short) / ~5 % (long) of cuts (deterministic by shot index), push by default; beat shots use their recipe
  const lt = Math.max(0, t - s.start);
  const fx = s.draw(ctx, lt, t, { i, dur: s.end - s.start, t0: s.start, settle: s.settle ?? (i > 0 && hash1(i * 3.7) < HOUSE.settleShare ? HOUSE.settle : 0) }) || {};
  ctx.restore();
  return fx;
}
function _trOf(s) { const n = s.tr || 'cut'; return { name: n, d: s.trDur ?? (typeof TRANS_DUR !== 'undefined' && TRANS_DUR[n] !== undefined ? TRANS_DUR[n] : .2), o: s.trO || {} }; }

// ---------- rewind loop: back through earlier shots, 3 frames each, landing on frame 0 ----------
function _rewindSource(t) {
  const R = EP.rewind; if (!R || t < R.at) return null;
  const k = (t - R.at) / R.dur;
  if (k >= 1) return { src: 0, k: 1 };
  const step = 3 / FPS, n = Math.floor((t - R.at) / step), total = Math.floor(R.dur / step);
  const mids = _SH.filter(s => s.start < R.at).map(s => (s.start + s.end) / 2).reverse();
  if (n >= total - 1 || !mids.length) return { src: 0, k: 1 };      // last step: a clean copy of frame 0 (seamless loop)
  return { src: mids[Math.floor(n * mids.length / Math.max(1, total - 1)) % mids.length], k };
}

// ---------- frame ----------
function shotIndex(t) { let i = _SH.findIndex(s => t >= s.start && t < s.end); return i < 0 ? _SH.length - 1 : i; }
function renderFrame(f) {
  let t = f / FPS;
  let rw = _rewindSource(t);
  const tt = rw ? rw.src : t;
  if (rw && rw.k >= 1) { t = tt; rw = null; }   // the loop lands: render frame 0 exactly as it was
  const i = shotIndex(tt), s = _SH[i];
  out.setTransform(1, 0, 0, 1, 0, 0); out.globalAlpha = 1; out.filter = 'none'; out.globalCompositeOperation = 'source-over';
  out.fillStyle = '#000'; out.fillRect(0, 0, W, H);
  let fx = _renderShot(actx, i, tt);
  // transition window centred on the cut between shot i-1 / i or i / i+1
  let done = false;
  if (!rw) {
    const nx = _SH[i + 1], pv = _SH[i - 1];
    const trN = _trOf(s), trP = pv ? _trOf(pv) : null;
    if (nx && trN.name !== 'cut' && t > s.end - trN.d / 2 && typeof TRANS !== 'undefined' && TRANS[trN.name]) {
      _renderShot(bctx2, i + 1, t);
      TRANS[trN.name](out, bufA, bufB, clamp((t - (s.end - trN.d / 2)) / trN.d), trN.o); done = true;
    } else if (pv && trP.name !== 'cut' && t < s.start + trP.d / 2 && typeof TRANS !== 'undefined' && TRANS[trP.name]) {
      _renderShot(bctx2, i - 1, t);
      TRANS[trP.name](out, bufB, bufA, clamp((t - (s.start - trP.d / 2)) / trP.d), trP.o); done = true;
    }
  }
  if (!done) {
    // house punch-ins on caption beats (screen space), unless the shot handles its own camera punches
    // the punch scales about the framed face (fx.focus), clamped so the frame edges never come inside the picture
    let z = 1;
    if (fx.autoPunch !== false && !rw) for (const pt of _cameraBeats(s.start, s.end)) { const d = t - pt; if (d >= 0 && d < .4) z = Math.max(z,1 + (FORMAT==="short"?.022:.026) * Math.exp(-d / .062)); }
    const px = fx.focus ? clamp(fx.focus[0], 0, W) : CX, py = fx.focus ? clamp(fx.focus[1], 0, H) : CY;
    out.save(); out.translate(px, py); out.scale(z, z); out.translate(-px, -py); out.drawImage(bufA, 0, 0); out.restore();
  }
  // full-frame effects
  if (fx.glitch && typeof TRANS !== 'undefined' && TRANS.glitch) { tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.drawImage(canvas, 0, 0); TRANS.glitch(out, bufT, bufT, .5, { amount: fx.glitch }); }
  // full-frame flash from a shot (fx.flash 0..1): capped at .7 so it never renders a blank frame (bible/09 section 4)
  let fl = fx.flash || 0;
  if (fl > 0) { out.save(); SCREEN(out); out.globalAlpha = clamp(fl) * .7; out.fillStyle = fx.flashCol || '#fff'; out.fillRect(0, 0, W, H); out.restore(); }
  // UI, HUD, captions
  if (fx.ui) { out.save(); fx.ui(out, Math.max(0, tt - s.start), tt); out.restore(); }
  if (typeof HUD === 'function' && fx.hud !== false && !rw) { out.save(); HUD(out, t); out.restore(); }
  if (!rw) drawCaption(out, t, fx);
  if (rw && typeof FX !== 'undefined' && FX.rewind && rw.k < 1) FX.rewind(out, t, 1);
}

// ---------- sound cues for audio.py ----------
// explicit CUES from shots.js + automatic: whoosh on whip / zoom / spin transitions, pop on punch beats (soft),
// rewind sound for the rewind loop
function allCues() {
  const c = (typeof CUES !== 'undefined' ? CUES.slice() : []);
  _SH.forEach((s, i) => { const tr = s.tr || 'cut'; if (i < _SH.length - 1 && ['whip', 'zoomThrough', 'spin', 'smear', 'push'].includes(tr)) c.push([s.end - .12, 'whoosh', .45]); if (tr === 'smoke' || tr === 'poof') c.push([s.end - .1, 'poof', .6]); if (tr === 'glitch') c.push([s.end - .1, 'glitch', .5]); });
  if (EP.rewind) c.push([EP.rewind.at, 'rewind', .7]);
  return c.filter(x => x[0] >= 0 && x[0] < DUR).sort((a, b) => a[0] - b[0]);
}
window.renderFrame = renderFrame; window.TOTAL_FRAMES = TOTAL_FRAMES; window.DUR = DUR;
window.SHOT_SPANS = _SH.map(s => [s.start, s.end]); window.allCues = allCues;
window.MUSIC_PLAN = typeof MUSIC !== 'undefined' ? MUSIC : [[0, 'happy']];
window.grab = (q = .93) => canvas.toDataURL('image/jpeg', q);
// live preview: index.html?t=12.3 shows one frame; click plays with the voice
(() => {
  if (navigator.webdriver) return;
  const q = new URLSearchParams(location.search);
  const go = () => {
    if (q.has('t')) { renderFrame(Math.round(+q.get('t') * FPS)); return; }
    const a = new Audio('../audio/mix.wav'); let t0 = null;
    const tick = now => { if (t0 === null) t0 = now; const t = (now - t0) / 1000; renderFrame(Math.min(TOTAL_FRAMES - 1, Math.round(t * FPS))); if (t < DUR) requestAnimationFrame(tick); };
    document.body.onclick = () => { a.play(); requestAnimationFrame(tick); };
    renderFrame(0);
  };
  document.fonts.ready.then(go);
})();
