// =====================================================================================
//  Patch Studio engine v2 · sets_v18_long: V18 long-form extensions, driven by studio.json data
//
//  Added as a new file (LOCK.json: extend, never rewrite). Loaded after sets_v17.js; everything below
//  wraps public hooks (ACT.draw, CP.draw, STUDIO.v16actor, STUDIO.build, window.HUD), so plans without
//  these fields render exactly as before.
//
//  1. cast entry  "hat": "strawberry"         a hat drawn in the rig's own head frame (bob, flip, lean, head tilt)
//  2. scene  { "kind": "base", "base": "v18world", "options": { "world": "<any set>", ... } }
//     card.setO.clones = { id: 'pip', n, x0, x1 (offsets from the frame centre, 1080 units), y0, y1 (feet rows, 0..1 of
//       the height, back -> front), scale (front head = scale * S0), back (.55), mood: idle|cheer|panic|sleep|shout|run,
//       faces: [...], seed, p (parallax), real: [u, v] (0..1 inside the crowd: that one wears the hat), hat: 'strawberry',
//       sway, speed }   a crowd of one cast member's copies drawn with the real rig (cached sprites)
//  3. card graphic { "type": "ui", "fn": "<UI function>", "at": s, "until": s, "opts": { ... } }
//       any UI.* panel (timer, players, ruleCard, toast, error, modal, chat, counter, thought, notify, gameHud, loading)
//       x, y, w, h, x0, x1, y0, y1 between 0 and 1.5 are fractions of the frame; 'at' starts it on the shot clock
//  4. PLAN.hud = [ { fn, from: ref, until: ref, opts, keys: { <opt>: [[ref, value], ...] } } ]   persistent HUD keyed to
//       the voice: a doubling meter, a countdown, a leaderboard. keys are interpolated per frame (step: true = no ease).
// =====================================================================================
(function () {
  if (typeof CP === 'undefined' || typeof ACT === 'undefined') return;
  const V18 = window.V18 = window.V18 || {};
  const hidden = k => typeof window !== 'undefined' && window.__HIDE && window.__HIDE[k];

  // ---------------------------------------------------------------- 1. hats
  const INKC = (CP && CP.INK) || '#2A1B2E';
  V18.strawberryHat = function (ctx, x, base, w, t) {
    // a knitted strawberry: red dome with seeds over the hair, a green leaf crown and a stalk on top
    const h = w * .62, lw = Math.max(2, w * .035);
    ctx.save(); ctx.translate(x, base);
    const dome = new Path2D();
    dome.moveTo(-w * .55, 0);
    dome.bezierCurveTo(-w * .6, -h * .75, -w * .3, -h * 1.05, 0, -h * 1.05);
    dome.bezierCurveTo(w * .3, -h * 1.05, w * .6, -h * .75, w * .55, 0);
    dome.quadraticCurveTo(0, h * .16, -w * .55, 0); dome.closePath();
    const g = ctx.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, '#FF5A6E'); g.addColorStop(1, '#D9213F');
    ctx.fillStyle = g; ctx.fill(dome);
    ctx.save(); ctx.clip(dome);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(-w * .22, -h * .72, w * .14, h * .16, -.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFE27A';
    for (let r = 0; r < 4; r++) for (let c = -3; c <= 3; c++) {
      const sx = (c + (r % 2) * .5) * w * .15, sy = -h * (.2 + r * .21);
      ctx.beginPath(); ctx.ellipse(sx, sy, w * .022, w * .034, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.lineWidth = lw; ctx.strokeStyle = INKC; ctx.lineJoin = 'round'; ctx.stroke(dome);
    // knit brim
    ctx.beginPath(); ctx.moveTo(-w * .55, 0); ctx.quadraticCurveTo(0, h * .16, w * .55, 0);
    ctx.lineWidth = lw * 2.6; ctx.strokeStyle = '#B8162F'; ctx.stroke(); ctx.lineWidth = lw; ctx.strokeStyle = INKC; ctx.stroke();
    // leaf crown
    const sway = Math.sin((t || 0) * 3.1) * .08;
    ctx.save(); ctx.translate(0, -h * 1.0); ctx.rotate(sway);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * .55;
      ctx.save(); ctx.rotate(a + Math.PI / 2);
      const L = new Path2D(); L.moveTo(0, 0); L.quadraticCurveTo(w * .1, -w * .1, 0, -w * .24); L.quadraticCurveTo(-w * .1, -w * .1, 0, 0);
      ctx.fillStyle = i % 2 ? '#3FBF5A' : '#52D46B'; ctx.fill(L); ctx.lineWidth = lw * .8; ctx.strokeStyle = INKC; ctx.stroke(L);
      ctx.restore();
    }
    ctx.beginPath(); ctx.moveTo(0, -w * .02); ctx.quadraticCurveTo(w * .03, -w * .14, w * .07, -w * .2);
    ctx.lineWidth = lw * 2.2; ctx.strokeStyle = INKC; ctx.stroke(); ctx.lineWidth = lw * 1.2; ctx.strokeStyle = '#3FA34F'; ctx.stroke();
    ctx.restore();
    ctx.restore();
  };
  V18.HATS = { strawberry: V18.strawberryHat };
  // the rig's own transform up to the head (cast.js draw(): feet frame, hip lean, neck tilt)
  // hat: 'strawberry' | { kind, from (shot s: it pops on), dy: n | [[t, v]] (share of the head height: + slides down
  //   over the eyes), until }
  V18.hatOn = function (ctx, o, hat) {
    const kind = typeof hat === 'string' ? hat : hat.kind || 'strawberry', fn = V18.HATS[kind]; if (!fn) return;
    let popK = 1, dy = 0;
    if (typeof hat === 'object') {
      const lt = V18.lt;
      if (hat.from !== undefined) { const e = (lt - hat.from) / .2; if (e < 0) return; popK = e >= 1 ? 1 : Math.sin(e * Math.PI * .5) * (1 + .25 * Math.sin(e * Math.PI)); }
      if (hat.until !== undefined && lt >= hat.until) return;
      dy = V18.KF(hat.dy ?? 0) || 0;
    }
    // sitting (cast.js geo: legs at 0.45 of their length) lowers the head by the rest of the leg
    const g = CP.metrics(o.id, o.s || S0), sitDrop = o.pose && o.pose.sit ? g.legH * .55 : 0, u = g.u, legH = g.legH - sitDrop, hY = g.hY + sitDrop, hh = g.hh, tY = g.tY + sitDrop;
    const t = o.t || 0, bob = (o.bob ?? 0) * Math.sin(t * 6) * u * .02, sq = o.squash || 0, lean = o.lean || 0;
    ctx.save();
    ctx.translate(o.x, o.y + bob);
    if (o.flip) ctx.scale(-1, 1);
    if (o.tilt) ctx.rotate(o.tilt);
    if (sq) ctx.scale(1 + sq * .6, 1 - sq);
    ctx.translate(Math.sin(lean) * legH * .15, -legH); ctx.rotate(lean); ctx.translate(0, legH);
    const neckY = tY + u * .04;
    if (o.headTilt) { ctx.translate(0, neckY); ctx.rotate(o.headTilt); ctx.translate(0, -neckY); }
    const nod = Math.max(-1, Math.min(1, o.headNod || 0)), turn = Math.max(-1, Math.min(1, o.headTurn || 0));
    const hy = hY + hh * (V18.HAT_SEAT ?? .2) + nod * hh * .03 + dy * hh;
    if (popK !== 1) { ctx.translate(turn * u * .05, hy); ctx.scale(popK, popK); ctx.translate(-turn * u * .05, -hy); }
    fn(ctx, turn * u * .05, hy, u * (V18.HAT_W ?? 1.12), t);
    ctx.restore();
  };
  // cast "alpha" (reflection, a copy dissolving) and "blur" (rack focus): number or [[t, v]] keyframes
  let HAT = null, LOOK = null;
  const actDraw0 = ACT.draw;
  ACT.draw = function (ctx, spec) {
    const ph = HAT, pl = LOOK; HAT = (spec && spec.hat) || null; LOOK = spec && (spec.alpha !== undefined || spec.blur !== undefined) ? { a: spec.alpha, b: spec.blur } : null;
    try { return actDraw0.apply(this, arguments); } finally { HAT = ph; LOOK = pl; }
  };
  const cpDraw0 = CP.draw;
  CP.draw = function (ctx, o) {
    const a = LOOK && LOOK.a !== undefined ? V18.KF(LOOK.a) : 1, b = LOOK && LOOK.b !== undefined ? V18.KF(LOOK.b) : 0;
    if (a < 1 || b > .3) { ctx.save(); ctx.globalAlpha *= Math.max(0, a); if (b > .3) ctx.filter = `blur(${b.toFixed(1)}px)`; }
    try { const r = cpDraw0.apply(this, arguments); if (HAT && o && o.id && o.id !== 'button') V18.hatOn(ctx, o, HAT); return r; }
    finally { if (a < 1 || b > .3) ctx.restore(); }
  };
  // card cast fields "hat", "alpha", "blur" reach the actor spec through the V16 actor hook
  const hookActor = () => {
    if (typeof STUDIO === 'undefined' || STUDIO._v18actor) return;
    const a0 = STUDIO.v16actor;
    STUDIO.v16actor = function (card, c, o) { if (c && c.hat) o.hat = c.hat; if (c && c.alpha !== undefined) o.alpha = c.alpha; if (c && c.blur !== undefined) o.blur = c.blur; return a0 ? a0.apply(this, arguments) : undefined; };
    STUDIO._v18actor = true;
  };

  // ---------------------------------------------------------------- 2. clone crowds
  const SPR = {};
  const REF = 150 * U;                                   // sprites are drawn at an adult head width and scaled
  const MOODS = {
    idle: [['idle', 0], ['idle', 1]], cheer: [['cheer', 0], ['cheer', 1]], shout: [['cheer', 0], ['point', 1]],
    panic: [['cheer', 0], ['shrug', 1]], sleep: [['idle', 0], ['idle', 1]], run: [['run', 0], ['run', 1]], wave: [['wave', 0], ['idle', 1]],
  };
  const MOOD_FACE = { idle: ['happy', 'grin', 'smug', 'curious'], cheer: ['grin', 'laugh', 'starry', 'happy'], shout: ['yell', 'grin', 'laugh'],
    panic: ['panic', 'shock', 'worried'], sleep: ['sleepy'], run: ['determined', 'grin'], wave: ['happy', 'grin'] };
  function sprite(id, pose, face, hat, frame, turn = 0, stain = false) {
    const key = [id, pose, face, hat || '', frame, turn, stain].join('|');
    if (SPR[key]) return SPR[key];
    const cw = Math.ceil(REF * 3.2), ch = Math.ceil(REF * 4.4), c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d'), fx = cw / 2, fy = ch - REF * .25;
    const prev = HAT; HAT = hat || null;
    try { CP.draw(x, { id, x: fx, y: fy, s: REF, pose, face, t: frame * .37, look: turn ? [turn, -.1] : [0, 0], headTurn: turn * .85 }); } finally { HAT = prev; }
    if (stain) { const g = CP.metrics(id, REF); x.fillStyle = 'rgba(150,92,40,.85)'; x.beginPath(); x.ellipse(fx + g.u * .12, fy + g.tY + g.tH * .35, g.u * .1, g.u * .06, -.3, 0, Math.PI * 2); x.fill(); }
    return (SPR[key] = { c, fx, fy });
  }
  const hsh = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  function layout(n, seed) {
    const rows = Math.max(1, Math.round(Math.sqrt(n * .35))), cols = Math.ceil(n / rows), out = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c; if (i >= n) break;
      const id = seed * 1000 + i;
      const v = rows === 1 ? .5 : (r + .5 + (hsh(id, 1) - .5) * .6) / rows, u = (c + .5 + (r % 2) * .5 + (hsh(id, 2) - .5) * .7) / (cols + .5);
      out.push({ u: Math.min(1, Math.max(0, u)), v: Math.min(1, Math.max(0, v)), id, i });
    }
    return out;
  }
  V18.clones = function (ctx, cam, t, o) {
    const n = Math.max(0, o.n | 0); if (!n) return;
    const id = o.id || 'pip', mood = o.mood || 'idle', seed = o.seed ?? 3, frames = MOODS[mood] || MOODS.idle;
    const faces = o.faces || MOOD_FACE[mood] || ['happy'];
    const x0 = CX + (o.x0 ?? -900) * U, x1 = CX + (o.x1 ?? 900) * U, y0 = (o.y0 ?? .55) * H, y1 = (o.y1 ?? .86) * H;
    const sc = (o.scale ?? .42), back = o.back ?? .55, L = layout(n, seed);
    let realId = null;
    if (o.real) { let best = 1e9; for (const a of L) { const d = (a.u - o.real[0]) ** 2 + (a.v - o.real[1]) ** 2; if (d < best) { best = d; realId = a.id; } } }
    L.sort((a, b) => a.v - b.v);
    ctx.save(); applyCam(ctx, cam, o.p ?? 1);
    // depth of field: a far crowd (parallax p < .9) is softened, like the competitor's background extras
    const bl = o.blur ?? ((o.p ?? 1) < .9 ? (1 - (o.p ?? 1)) * 5 * U : 0);
    if (bl > .3) ctx.filter = `blur(${bl.toFixed(2)}px)`;
    // appear: { at, from (members before it are there), dur } and vanish: { at, to (members after it stay), dur } on the shot clock
    const lt = V18.lt, ap = o.appear, vn = o.vanish;
    const rank = a => hsh(a.id, 11);
    for (const a of L) {
      let pop = 1, isRealA = a.id === realId;
      if (ap && !isRealA) { const k0 = (ap.from ?? 0) / n, r = rank(a); if (r >= k0) { const at = (ap.at ?? 0) + (ap.dur ?? .5) * (r - k0) / Math.max(1e-3, 1 - k0); const e = (lt - at) / .18; if (e < 0) continue; pop = e >= 1 ? 1 : Math.sin(e * Math.PI * .5) * (1 + .3 * Math.sin(e * Math.PI)); } }
      if (vn && !isRealA) { const k1 = (vn.to ?? 0) / n, r = rank(a); if (r >= k1) { const at = (vn.at ?? 0) + (vn.dur ?? .6) * (1 - (r - k1) / Math.max(1e-3, 1 - k1)); const e = (lt - at) / .14; if (e >= 1) continue; if (e > 0) pop = 1 - e; } }
      const k = back + (1 - back) * a.v, s = sc * S0 * k * (1 + (hsh(a.id, 5) - .5) * .06) * pop;
      if (s < .5) continue;
      const ph = hsh(a.id, 3), sp = .8 + hsh(a.id, 4) * .5, w = t * sp * 6.283;
      let x = x0 + (x1 - x0) * a.u + Math.sin(w * .35 + ph * 6.3) * (o.sway ?? 6) * U * k;
      if (mood === 'run') { const span = x1 - x0; x = x0 + ((((x - x0) + (o.dir ?? 1) * (o.speed ?? 240) * U * k * t) % span) + span) % span; }
      const y = y0 + (y1 - y0) * a.v;
      const hop = mood === 'cheer' || mood === 'shout' ? Math.abs(Math.sin(w * 1.1 + ph * 6.3)) * .16 * s : mood === 'panic' ? Math.abs(Math.sin(w * 2.2 + ph * 6.3)) * .1 * s : Math.abs(Math.sin(w * .5 + ph * 6.3)) * .03 * s;
      const fr = (Math.floor(t * sp * (mood === 'sleep' ? .6 : 2.6) + ph * 2) % frames.length + frames.length) % frames.length;
      const isReal = isRealA;
      const face = o.realFace && isReal ? o.realFace : faces[Math.floor(hsh(a.id, 6) * faces.length)];
      // turnAt: everyone looks away (3/4 heads) until the shot second turnAt, then snaps to the camera with a short stagger
      const away = o.turnAt !== undefined && lt < o.turnAt + hsh(a.id, 12) * (o.turnSpread ?? .12) ? (hsh(a.id, 13) < .5 ? -1 : 1) : 0;
      const S = sprite(id, frames[fr][0], face, isReal ? (o.hat || 'strawberry') : null, frames[fr][1], away, !!o.stain);
      const f = s / REF, flip = hsh(a.id, 7) < .5 && mood !== 'run';
      ctx.save(); ctx.translate(x, y - hop); if (flip || (mood === 'run' && (o.dir ?? 1) < 0)) ctx.scale(-1, 1);
      ctx.drawImage(S.c, -S.fx * f, -S.fy * f, S.c.width * f, S.c.height * f);
      ctx.restore();
      if (mood === 'sleep' && hsh(a.id, 8) < .25 && s > 30 * U) {
        const zt = (t * .7 + ph) % 1; ctx.save(); ctx.globalAlpha = Math.sin(zt * Math.PI) * .9; ctx.fillStyle = '#9FD8FF';
        ctx.font = `700 ${Math.round(s * .38)}px "Lilita One", sans-serif`; ctx.fillText('z', x + s * .45, y - s * 2.6 - zt * s * .8); ctx.restore();
      }
    }
    ctx.restore();
  };
  // ---------------------------------------------------------------- 2b. world overlays
  // shot-local clock (set by the STUDIO.build wrapper for every shot) so set options can be keyframed: [[lt, v], ...]
  V18.lt = 0;
  const KF = (v, lt = V18.lt) => {
    if (!Array.isArray(v) || !Array.isArray(v[0])) return v;
    if (lt <= v[0][0]) return v[0][1];
    for (let i = 1; i < v.length; i++) if (lt < v[i][0]) { const [a, va] = v[i - 1], [b, vb] = v[i]; if (typeof va !== 'number') return va; const k = (lt - a) / Math.max(1e-3, b - a); return va + (vb - va) * k * k * (3 - 2 * k); }
    return v[v.length - 1][1];
  };
  V18.KF = KF;
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const fs = (c, fill, lw, ink = INKC) => { c.fillStyle = fill; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = ink; c.lineJoin = 'round'; c.stroke(); } };
  const label = (c, txt, x, y, size, fill, stroke) => {
    c.save(); c.font = `400 ${Math.round(size)}px "Lilita One", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = size * .22; c.strokeStyle = stroke || INKC; c.lineJoin = 'round'; c.strokeText(txt, x, y); c.fillStyle = fill; c.fillText(txt, x, y); c.restore();
  };
  // the two-player door: a stone gate with two leaves and two pressure pads in front (P1, P2)
  //   o.door2 = { open 0..1, p1 0..1, p2 0..1 (pad pressed), pads [-290, 290], label, sub, x, glow }
  V18.door2 = function (ctx, cam, t, d) {
    const sc = d.scale ?? .74, x = CX + (d.x || 0) * U, open = KF(d.open ?? 0), gw = 760 * U * sc, gh = 760 * U * sc, y0 = FLOOR - 30 * U, lw = 6 * U;
    ctx.save(); applyCam(ctx, cam, 1);
    // light behind the door
    if (open > .02) {
      const g = ctx.createRadialGradient(x, y0 - gh * .4, 20 * U, x, y0 - gh * .4, gw * .7);
      g.addColorStop(0, `rgba(255,246,190,${.95 * open})`); g.addColorStop(1, 'rgba(255,214,90,0)');
      ctx.fillStyle = g; ctx.fillRect(x - gw, y0 - gh * 1.2, gw * 2, gh * 1.25);
    }
    // opening frame
    rr(ctx, x - gw * .42, y0 - gh * .86, gw * .84, gh * .86, 30 * U); fs(ctx, open > .02 ? '#FFF3B8' : '#2B2355', 0);
    // leaves
    const lw2 = gw * .42 * (1 - open);
    for (const sd of [-1, 1]) {
      const lx = sd < 0 ? x - gw * .42 : x + gw * .42 - lw2;
      if (lw2 > 2) {
        rr(ctx, lx, y0 - gh * .86, lw2, gh * .86, 10 * U); fs(ctx, '#7B4FD6', lw);
        ctx.save(); ctx.globalAlpha = .9;
        for (let r = 0; r < 4; r++) { rr(ctx, lx + lw2 * .14, y0 - gh * .8 + r * gh * .2, lw2 * .72, gh * .15, 8 * U); fs(ctx, '#9670E8', lw * .6); }
        ctx.restore();
      }
    }
    // pillars and arch
    for (const sd of [-1, 1]) {
      const px = x + sd * gw * .5 - 70 * U;
      rr(ctx, px, y0 - gh, 140 * U, gh, 16 * U); fs(ctx, '#C9B8F2', lw);
      for (let r = 0; r < 5; r++) { ctx.beginPath(); ctx.moveTo(px + 8 * U, y0 - gh + (r + 1) * gh / 6); ctx.lineTo(px + 132 * U, y0 - gh + (r + 1) * gh / 6); ctx.lineWidth = 3 * U; ctx.strokeStyle = '#A693DA'; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(px + 70 * U, y0 - gh - 26 * U, 30 * U, 0, Math.PI * 2); fs(ctx, d.p1 !== undefined && KF(sd < 0 ? d.p1 : d.p2) > .5 ? '#5BE37A' : '#FF5A6E', lw);
    }
    rr(ctx, x - gw * .62, y0 - gh - 120 * U, gw * 1.24, 130 * U, 26 * U); fs(ctx, '#2D2A6E', lw);
    // the sign's box on the canvas, so the caption placer keeps off it this frame
    try { const M = ctx.getTransform(), a = M.transformPoint(new DOMPoint(x - gw * .62, y0 - gh - 120 * U)), b = M.transformPoint(new DOMPoint(x + gw * .62, y0 - gh + 10 * U)); V18._signBox = [a.x, a.y, b.x, b.y]; } catch (e) { }
    label(ctx, d.label || 'LAST DOOR', x, y0 - gh - 72 * U, 64 * U, '#FFD23F');
    label(ctx, d.sub || '2 PLAYERS NEEDED', x, y0 - gh - 22 * U, 34 * U, '#FFFFFF');
    // pads (in front, on the floor line)
    const pads = d.pads || [-290, 290];
    pads.forEach((dx, i) => {
      const k = KF(i ? d.p2 ?? 0 : d.p1 ?? 0), px = CX + dx * U, py = FLOOR + 4 * U, w = 250 * U, h = 64 * U, sink = k * 10 * U;
      ctx.beginPath(); ctx.ellipse(px, py + 12 * U, w * .56, h * .62, 0, 0, Math.PI * 2); fs(ctx, '#3B3470', lw);
      ctx.beginPath(); ctx.ellipse(px, py + sink, w * .5, h * .5, 0, 0, Math.PI * 2); fs(ctx, k > .5 ? '#5BE37A' : '#FF8A3D', lw);
      if (k > .5) { ctx.save(); ctx.globalAlpha = .45; ctx.beginPath(); ctx.ellipse(px, py + sink, w * .62, h * .64, 0, 0, Math.PI * 2); ctx.lineWidth = 10 * U; ctx.strokeStyle = '#B6FFC6'; ctx.stroke(); ctx.restore(); }
      label(ctx, 'P' + (i + 1), px, py + sink, 34 * U, '#FFFFFF');
    });
    ctx.restore();
  };
  // a flower (daisy / tulip), world units; used by flower fields and the giant flower prop
  V18.flower = function (c, x, y, s, kind, col, t, seed) {
    const sway = Math.sin(t * 2.2 + seed * 3.1) * .06, lw = Math.max(1.5, s * .05);
    c.save(); c.translate(x, y); c.rotate(sway);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * .12, -s * .9, 0, -s * 1.8); c.lineWidth = s * .14; c.strokeStyle = INKC; c.stroke(); c.lineWidth = s * .08; c.strokeStyle = '#3FBF5A'; c.stroke();
    c.beginPath(); c.ellipse(s * .22, -s * .7, s * .26, s * .1, -.6, 0, Math.PI * 2); fs(c, '#52D46B', lw);
    c.translate(0, -s * 1.85);
    if (kind === 'tulip') {
      c.beginPath(); c.moveTo(-s * .38, -s * .1); c.lineTo(-s * .34, -s * .62); c.lineTo(-s * .14, -s * .4); c.lineTo(0, -s * .7); c.lineTo(s * .14, -s * .4); c.lineTo(s * .34, -s * .62); c.lineTo(s * .38, -s * .1); c.quadraticCurveTo(0, s * .32, -s * .38, -s * .1); fs(c, col, lw);
    } else {
      for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * Math.PI / 4); c.beginPath(); c.ellipse(0, -s * .34, s * .15, s * .3, 0, 0, Math.PI * 2); fs(c, col, lw); c.restore(); }
      c.beginPath(); c.arc(0, 0, s * .2, 0, Math.PI * 2); fs(c, '#FFC93C', lw);
    }
    c.restore();
  };
  // o.flowers = { n, y0, y1 (rows 0..1 of the height), x0, x1, grow 0..1 (keyframed: they pop up), scale, seed }
  V18.flowers = function (ctx, cam, t, f) {
    const n = f.n ?? 120, grow = KF(f.grow ?? 1), seed = f.seed ?? 5, x0 = CX + (f.x0 ?? -1400) * U, x1 = CX + (f.x1 ?? 1400) * U, y0 = (f.y0 ?? .6) * H, y1 = (f.y1 ?? 1.02) * H;
    const cols = ['#FF6FA8', '#FFFFFF', '#FFD23F', '#B98BFF', '#FF8A3D', '#6FD3FF'];
    const L = []; for (let i = 0; i < n; i++) L.push({ u: hsh(seed * 99 + i, 1), v: hsh(seed * 99 + i, 2), i });
    L.sort((a, b) => a.v - b.v);
    ctx.save(); applyCam(ctx, cam, 1);
    for (const a of L) {
      const k = Math.min(1, Math.max(0, grow * 1.6 - hsh(a.i, 3) * .6)); if (k <= 0) continue;
      const pop = k < 1 ? Math.sin(k * Math.PI * .5) * (1 + .25 * Math.sin(k * Math.PI)) : 1;
      const s = (f.scale ?? 46) * U * (.55 + .45 * a.v) * pop;
      V18.flower(ctx, x0 + (x1 - x0) * a.u, y0 + (y1 - y0) * a.v, s, hsh(a.i, 4) < .35 ? 'tulip' : 'daisy', cols[Math.floor(hsh(a.i, 5) * cols.length)], t, a.i);
    }
    ctx.restore();
  };
  // a giant face in the sky (a parent looking down through the screen): o.skyFace = { id, face, x, y (0..1), s (x S0), look, tilt }
  V18.skyFace = function (ctx, cam, t, sf) {
    const id = sf.id || 'mom', s = S0 * (sf.s ?? 4.2), x = (sf.x ?? .5) * W, face = KF(sf.face || 'happy');
    const g = CP.metrics(id, s), y = (sf.y ?? .34) * H + g.headCenterOffset;
    const spec = { id, speaks: 'auto', seed: 2 };
    let mouth = null; try { mouth = ACT.mouthAt(spec, t, face); } catch (e) { }
    ctx.save(); ctx.globalAlpha = sf.alpha ?? .96;
    CP.draw(ctx, Object.assign({ id, x, y, s, pose: 'idle', face, t, look: sf.look || [0, .4], headTilt: sf.tilt || 0 }, mouth ? { mouth } : {}));
    ctx.restore();
  };
  // props for inserts and showcases
  // (props.js loads after this file: register when the plan is built)
  V18.registerProps = function () {
    if (typeof PROP === 'undefined' || PROP.strawberryHat) return;
    PROP.giantFlower = (o = {}) => (ctx, w) => { V18.flower(ctx, 0, 0, w * .55, o.kind || 'daisy', o.col || '#FF6FA8', o.t || 0, 1); };
    PROP.strawberryHat = (o = {}) => (ctx, w) => { V18.strawberryHat(ctx, 0, -w * .05, w, o.t || 0); };
  };
  // any set + overlays (door, flowers, clones, sky face)
  SETS.v18world = function (ctx, cam, t, o = {}) {
    const base = o.world || 'patchPark';
    const o2 = Object.assign({}, o);
    for (const k in o2) if (!['clones', 'door2', 'flowers', 'skyFace', 'buttons'].includes(k) && Array.isArray(o2[k]) && Array.isArray(o2[k][0])) o2[k] = KF(o2[k]);
    // the giant face hangs in the sky (behind the world, in the sky pass): the competitor's parent-in-the-sky shot
    if (o.skyFace) { const sky0 = o.sky; o2.sky = (c, cm, tt) => { if (sky0) sky0(c, cm, tt); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); V18.skyFace(c, cm, tt, o.skyFace); c.restore(); }; }
    const S = (SETS[base] ? SETS[base](ctx, cam, t, o2) : null) || {};
    if (o.flowers && o.flowers.back) V18.flowers(ctx, cam, t, o.flowers);
    if (o.door2) V18.door2(ctx, cam, t, o.door2);
    if (o.clones) for (const c of [].concat(o.clones)) V18.clones(ctx, cam, t, c);
    if (o.flowers && !o.flowers.back) V18.flowers(ctx, cam, t, o.flowers);
    return S;
  };

  // ---------------------------------------------------------------- 3. card UI graphics + 4. plan HUD
  const FRAC = { x: W, w: W, x0: W, x1: W, y: H, h: H, y0: H, y1: H };
  const place = (o) => { const r = Object.assign({}, o); for (const k in FRAC) if (typeof r[k] === 'number' && r[k] >= -.5 && r[k] <= 1.5) r[k] = r[k] * FRAC[k]; return r; };
  // 16:9: the engine's long-form UI unit is sized for corner chrome; story panels read at the competitor's size with these
  V18.UI_SCALE = { modal: 1.75, toast: 1.6, notify: 1.6, ruleCard: 1.75, error: 1.8, shopCard: 1.8, players: 1.5, loading: 1.8, thought: 1.5, timer: 1.5, chat: 1.5, counter: 1.35 };
  V18.uiGraphic = function (ctx, g, l) {
    const fn = UI[g.fn]; if (typeof fn !== 'function') return;
    const lt = l - (g.at || 0); if (lt < 0) return;
    const opts = place(g.opts || {});
    if (FORMAT === 'long' && opts.scale === undefined && V18.UI_SCALE[g.fn] && !(g.fn === 'timer' && opts.style === 'big')) opts.scale = V18.UI_SCALE[g.fn];
    if (g.until !== undefined && opts.out === undefined) opts.out = g.until - (g.at || 0);
    ctx.save(); try { fn(ctx, lt, opts); } catch (e) { if (!V18._warned) { console.warn('V18 ui', g.fn, e); V18._warned = true; } } ctx.restore();
  };
  const lerp1 = (a, b, k) => a + (b - a) * k;
  function keyed(list, t, step) {
    if (!list.length) return undefined;
    if (t <= list[0][0]) return list[0][1];
    for (let i = 1; i < list.length; i++) if (t < list[i][0]) {
      const [ta, va] = list[i - 1], [tb, vb] = list[i];
      if (step || typeof va !== 'number' || typeof vb !== 'number') return va;
      const k = (t - ta) / Math.max(1e-3, tb - ta); return lerp1(va, vb, k * k * (3 - 2 * k));
    }
    return list[list.length - 1][1];
  }
  let HUDS = null;
  function huds() {
    if (HUDS) return HUDS;
    HUDS = [];
    if (typeof PLAN === 'undefined' || !PLAN.hud || typeof STUDIO === 'undefined') return HUDS;
    for (const h of PLAN.hud) {
      const from = STUDIO.time(h.from ?? 0), until = h.until !== undefined ? STUDIO.time(h.until) : Infinity;
      const keys = {};
      for (const k in h.keys || {}) keys[k] = h.keys[k].map(([r, v]) => [STUDIO.time(r) - from, v]);
      const hide = (h.hideDuring || []).map(([a, b]) => [STUDIO.time(a), STUDIO.time(b)]);
      const opts = Object.assign({}, h.opts || {});
      if (h.badgeAt) opts.badgeAt = h.badgeAt.map(r => STUDIO.time(r) - from);
      HUDS.push({ fn: h.fn, from, until, keys, hide, opts, step: h.step });
    }
    return HUDS;
  }
  V18.hud = function (ctx, t) {
    if (hidden('hud')) return;
    for (const h of huds()) {
      if (t < h.from || t >= h.until || h.hide.some(([a, b]) => t >= a && t < b)) continue;
      const lt = t - h.from, o = place(h.opts);
      if (FORMAT === 'long' && o.scale === undefined && V18.UI_SCALE[h.fn]) o.scale = V18.UI_SCALE[h.fn];
      for (const k in h.keys) o[k] = k === 'value' && h.fn === 'meter' ? h.keys[k] : keyed(h.keys[k], lt, h.step);
      if (h.until !== Infinity && o.out === undefined) o.out = h.until - h.from;
      const fn = UI[h.fn]; if (typeof fn !== 'function') continue;
      ctx.save(); try { fn(ctx, lt, o); } catch (e) { if (!V18._hw) { console.warn('V18 hud', h.fn, e); V18._hw = true; } } ctx.restore();
    }
  };
  let hud0 = typeof window.HUD === 'function' ? window.HUD : null;
  const hudAll = (ctx, t) => { if (hud0) { ctx.save(); hud0(ctx, t); ctx.restore(); } V18.hud(ctx, t); };
  try { Object.defineProperty(window, 'HUD', { configurable: true, get: () => hudAll, set: f => { hud0 = f; } }); } catch (e) { }
  // wrap STUDIO.build: add the card UI graphics to each shot's UI pass (drawn and hidden with the 'ui' layer)
  const hookBuild = () => {
    if (typeof STUDIO === 'undefined' || !STUDIO.build || STUDIO._v18build) return;
    const b0 = STUDIO.build;
    STUDIO.build = function (PL) {
      V18.registerProps();
      hookUI();
      const out = b0.apply(this, arguments), cards = (PL && PL.cards) || [];
      out.forEach((s, i) => {
        const card = cards[i], gs = card && (card.graphics || []).filter(g => g.type === 'ui');
        if (!gs || !gs.length) return;
        const d0 = s.draw;
        s.draw = function (ctx, lt, t, info) {
          const r = d0.apply(this, arguments) || {}, ui0 = r.ui;
          r.ui = (c, l, tt) => { if (ui0) ui0(c, l, tt); if (!hidden('ui')) for (const g of gs) V18.uiGraphic(c, g, l); };
          return r;
        };
      });
      // every shot: the shot clock for keyframed set options, and the card effects (fx18)
      out.forEach((s, i) => {
        const card = cards[i] || {}, f = card.fx18, d0 = s.draw;
        s.draw = function (ctx, lt, t, info) {
          // fx18.loop = { a, b, n }: lag, the slice [a, b] of the shot plays n times (the same reach repeats)
          let lt2 = lt;
          if (f && f.loop) { const a = f.loop.a, d = Math.max(.05, f.loop.b - a), n = f.loop.n ?? 2; if (lt > a) lt2 = lt < a + d * n ? a + ((lt - a) % d) : lt - d * (n - 1); }
          const prev = V18.lt; V18.lt = lt2; V18._signBox = null;
          let r; try { r = d0.call(this, ctx, lt2, t - lt + lt2, info) || {}; } finally { V18.lt = prev; }
          // fx18.move = { z, x, y } (number or [[t, v]]): a camera move on the finished picture (tilt up a door, crane,
          //   push to a detail); x, y = the frame centre as 0..1 of the picture, z >= 1
          let mv = null;
          if (f && f.move && !hidden('vfx')) {
            const z = Math.max(1, KF(f.move.z ?? 1, lt)), mx = KF(f.move.x ?? .5, lt), my = KF(f.move.y ?? .5, lt);
            if (z > 1.001) mv = { z, sx: Math.min(W - W / z, Math.max(0, mx * W - W / z / 2)), sy: Math.min(H - H / z, Math.max(0, my * H - H / z / 2)) };
            if (z > 1.001) {
              const B = V18._mvBuf || (V18._mvBuf = document.createElement('canvas')); if (B.width !== W) { B.width = W; B.height = H; }
              const b2 = B.getContext('2d'); b2.setTransform(1, 0, 0, 1, 0, 0); b2.clearRect(0, 0, W, H); b2.drawImage(ctx.canvas, 0, 0);
              const sw = W / z, sh = H / z, sx = Math.min(W - sw, Math.max(0, mx * W - sw / 2)), sy = Math.min(H - sh, Math.max(0, my * H - sh / 2));
              ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(B, sx, sy, sw, sh, 0, 0, W, H); ctx.restore();
            }
          }
          if (f && !hidden('vfx') && (f.memory || f.night || f.red || f.wave || f.fade || f.tint || f.awning)) {
            const ui1 = r.ui;
            r.ui = (c, l, tt) => { V18.picture(c, l, f); if (ui1) ui1(c, l, tt); };
          }
          // V18 long-form stability & caption rules (matches all 6 competitor long videos):
          // 1. Suppress comp.js auto-punch micro-zoom jolts mid-shot unless card explicitly sets hit: true.
          if (typeof FORMAT !== 'undefined' && FORMAT === 'long' && card.hit !== true) r.autoPunch = false;
          // 2. Keep captions anchored dead-center horizontally (matching all 6 competitor long videos).
          //    Explicit card.cap overrides only y (never jumps left or right across cuts).
          if (typeof FORMAT !== 'undefined' && FORMAT === 'long') {
            const cp = card.cap || {};
            r.capX = cp.forceX && cp.x !== undefined ? cp.x * W : CX;
            r.capY = (cp.y ?? .815) * H;
          } else if (card.cap) {
            if (card.cap.y !== undefined) r.capY = card.cap.y * H;
            if (card.cap.x !== undefined) r.capX = card.cap.x * W;
          }
          if (f && !hidden('vfx')) {
            if (f.glitch) { const g = KF(f.glitch, lt); if (g > 0) r.glitch = g; }
            if (f.flash) { const a = lt - (f.flash.at ?? 0); if (a >= 0) r.flash = Math.max(r.flash || 0, (f.flash.k ?? .55) * Math.exp(-a / (f.flash.dur ?? .09))); }
            if (f.rewind) { const ui1 = r.ui, k = f.rewind; r.ui = (c, l, tt) => { if (ui1) ui1(c, l, tt); if (FX.rewind) FX.rewind(c, tt, typeof k === 'number' ? k : 1); }; }
          }
          return r;
        };
      });
      return out;
    };
    STUDIO._v18build = true;
  };
  // V4 long-form caption placer, in final-picture coordinates (after fx18.move): centred, never over a face (hair and
  //   hat included), never under the top HUD band; cap.feet keeps it off the feet and pads too (a footstep matters).
  //   Order of preference: the card's y (or the house line .815), the bottom line .9, then up the frame; then off-centre.
  V18.placeCaption = function (r, t, mv, cp) {
    const pref = (cp.y ?? .815) * H, A = r.anchors || {}, cam = r.cam;
    let cb = null; try { cb = typeof _captionBox === 'function' ? _captionBox(t) : null; } catch (e) { cb = null; }
    if (!cb || !cam || typeof toView !== 'function') return [CX, pref];
    const z0 = cam.z || 1, M = mv || { z: 1, sx: 0, sy: 0 }, scr = (x, y) => { const [a, b] = toView(cam, x, y); return [(a - M.sx) * M.z, (b - M.sy) * M.z]; };
    const boxes = [];                                 // [x0, y0, x1, y1, weight]: faces 100, signs 25, feet 6
    for (const id in A) {
      const a = A[id]; if (!a) continue;
      const [hx, hy] = scr(a.headX, a.headY), hw = a.headW * z0 * M.z;
      boxes.push([hx - hw * .72, hy - hw * 1.0, hx + hw * .72, hy + hw * .85, 100]);
      if (cp.feet) { const [fx_, fy] = scr(a.x, a.y), hw2 = (a.halfW || a.headW * .6) * z0 * M.z; boxes.push([fx_ - hw2 * 1.3, fy - hw * .5, fx_ + hw2 * 1.3, fy + hw * .35, 6]); }
    }
    if (V18._signBox) { const b = V18._signBox; boxes.push([(Math.min(b[0], b[2]) - M.sx) * M.z, (Math.min(b[1], b[3]) - M.sy) * M.z, (Math.max(b[0], b[2]) - M.sx) * M.z, (Math.max(b[1], b[3]) - M.sy) * M.z, 25]); }
    for (const b of cp.avoid || []) boxes.push([b[0] * W, b[1] * H, b[2] * W, b[3] * H, 25]);
    const area = cb.w * cb.h;
    const cost = (x, y) => { const x0 = x - cb.w / 2, x1 = x + cb.w / 2, y0 = y - cb.h / 2, y1 = y + cb.h / 2; let k = 0; for (const b of boxes) { const ix = Math.min(x1, b[2]) - Math.max(x0, b[0]), iy = Math.min(y1, b[3]) - Math.max(y0, b[1]); if (ix > 0 && iy > 0) k += b[4] * ix * iy / area; } return k; };
    const lo = .15 * H + cb.h / 2, hi = .93 * H - cb.h / 2, cl = y => Math.min(hi, Math.max(lo, y));
    const ys = [pref, .815 * H, .9 * H, .72 * H, .62 * H, .5 * H, .38 * H, .26 * H, .18 * H].map(cl);
    const xs = [CX, W * .3, W * .7, W * .22, W * .78].map(x => Math.min(W - cb.w / 2 - 30 * U, Math.max(cb.w / 2 + 30 * U, x)));
    let best = null, n = 0;
    for (const x of xs) for (const y of ys) { const c0 = cost(x, y), k = c0 + n++ * .004; if (c0 < .01) return [x, y]; if (!best || k < best[2]) best = [x, y, k]; }
    return [best[0], best[1]];
  };
  // picture effects drawn on the finished frame before the card's UI: memory (warm faded flashback), night (blue dusk,
  //   0..1 or keyframes), red (sweeping alarm reflection), wave ({ at, x, y, dur }: a golden ring), tint, fade (to black)
  V18.picture = function (c, l, f) {
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    if (f.night) { const k = KF(f.night, l); if (k > 0) { c.globalCompositeOperation = 'multiply'; c.globalAlpha = Math.min(1, k); c.fillStyle = '#3A4A9E'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = k * .18; c.fillStyle = '#0B1240'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; } }
    if (f.tint) { const k = KF(f.tint.k ?? .3, l); if (k > 0) { c.globalAlpha = k; c.fillStyle = f.tint.color || '#FFD9A0'; c.globalCompositeOperation = f.tint.mode || 'soft-light'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; } }
    if (f.red) { const a = l - (f.red.at ?? 0), d = f.red.dur ?? 1.2; if (a >= 0 && a <= d + .4) { const x = -W * .4 + (a / d) * W * 1.8, g = c.createLinearGradient(x - W * .25, 0, x + W * .25, H * .3); g.addColorStop(0, 'rgba(255,40,60,0)'); g.addColorStop(.5, 'rgba(255,40,60,.38)'); g.addColorStop(1, 'rgba(255,40,60,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = .12 * Math.max(0, 1 - Math.abs(a - d / 2) / d); c.fillStyle = '#FF2A3A'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; } }
    if (f.memory) { c.filter = 'sepia(.55) saturate(.75) brightness(1.06) contrast(.92)'; c.drawImage(c.canvas, 0, 0); c.filter = 'none'; const g = c.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, W * .62); g.addColorStop(0, 'rgba(255,240,215,0)'); g.addColorStop(1, 'rgba(255,240,215,.75)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    if (f.wave) { for (const w of [].concat(f.wave)) { const a = l - (w.at ?? 0), d = w.dur ?? 1.4; if (a < 0 || a > d) continue; const k = a / d, r = (.05 + k * 1.25) * W, x = (w.x ?? .5) * W, y = (w.y ?? .55) * H; c.globalAlpha = (1 - k) * .9; c.lineWidth = (40 + 90 * (1 - k)) * U; c.strokeStyle = '#FFD45A'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); c.globalAlpha = (1 - k) * .35; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,236,160,.0)'); g.addColorStop(.85, 'rgba(255,224,120,.55)'); g.addColorStop(1, 'rgba(255,224,120,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1; } }
    // awning ({ h: share of the frame, col, col2 }): a striped shop awning across the top of the frame, the foreground
    //   that crops the heads off a group ("four torsos seen from behind a shop awning")
    if (f.awning) { const a = f.awning, h = (a.h ?? .3) * H, n = a.n ?? 8, sw = W / n, sc = sw / 2;
      c.save(); c.filter = 'blur(1.5px)';
      for (let i = 0; i < n; i++) { c.beginPath(); c.moveTo(i * sw, 0); c.lineTo((i + 1) * sw, 0); c.lineTo((i + 1) * sw, h); c.arc(i * sw + sc, h, sc, 0, Math.PI, false); c.closePath(); c.fillStyle = i % 2 ? (a.col2 || '#FFF4E0') : (a.col || '#E8455C'); c.fill(); c.lineWidth = 5 * U; c.strokeStyle = '#3A2340'; c.stroke(); }
      c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, h * .78, W, h * .1); c.restore(); }
    if (f.fade) { const k = Math.min(1, Math.max(0, (l - (f.fade.at ?? 0)) / Math.max(.01, f.fade.dur ?? .2))); if (k > 0) { c.globalAlpha = k; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; } }
    c.restore();
  };
  // ---------------------------------------------------------------- 5. V18 HUD fixes (no overflow, no top clipping, crisp meter labels)
  // NOTE: ui.js loads AFTER sets_v18_long.js in index.html, so wrap inside hookUI() called from STUDIO.build().
  function hookUI() {
  if (typeof UI !== 'undefined' && UI.counter && !UI._v18counter) {
    const _counter0 = UI.counter;
    UI.counter = function (ctx, lt, o = {}) {
      if (typeof FORMAT !== 'undefined' && FORMAT === 'long') {
        const yVal = o.y ?? H * .065;
        // Big odometer card: self-contained auto-fit so 10-digit numbers (1,073,741,824 / 8,589,934,592) never touch the icon
        if (o.big) {
          const src = o.value !== undefined ? o.value : o.steps ? o.steps : ('to' in o) ? [[o.t0 ?? 0, o.from ?? 0], [o.t1 ?? 1, o.to]] : 0;
          const easeK = k => k * k * (3 - 2 * k);
          const evalVal = t => {
            if (typeof src === 'number') return src;
            if (typeof src === 'function') return src(t);
            if (!Array.isArray(src) || !src.length) return 0;
            if (t <= src[0][0]) return src[0][1];
            for (let i = 1; i < src.length; i++) if (t < src[i][0]) {
              const [ta, va] = src[i - 1], [tb, vb] = src[i];
              return va + (vb - va) * easeK(Math.min(1, Math.max(0, (t - ta) / Math.max(1e-3, tb - ta))));
            }
            return src[src.length - 1][1];
          };
          const fmtNum = n => (o.prefix || '') + Math.floor(n + 1e-6).toLocaleString('en-US') + (o.suffix || '');
          const val = evalVal(lt), str = o.fmt ? o.fmt(val) : fmtNum(val);
          const final = 'to' in o ? o.to : Array.isArray(src) && src.length ? src[src.length - 1][1] : val;
          const finalStr = o.fmt ? o.fmt(final) : fmtNum(final);
          const isGold = o.gold === true ? (final != null && val >= final - 1e-6) : (typeof o.gold === 'number' && val >= o.gold);
          const outDur = o.out;
          const aIn = Math.min(1, Math.max(0, lt / .16));
          const aOut = outDur !== undefined ? Math.min(1, Math.max(0, (outDur - lt) / .14)) : 1;
          const alpha = Math.min(aIn, aOut);
          if (alpha <= 0.01) return;
          const w = o.w ?? W * .56, h = o.h ?? Math.min(w * .23, H * .21);
          const cx = o.x ?? CX, cy = o.y ?? H * .38, r = h * .28;
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = alpha;
          const scPop = .9 + .1 * easeK(aIn);
          ctx.translate(cx, cy); ctx.scale(scPop, scPop); ctx.translate(-cx, -cy);
          // shadow + card body
          ctx.save(); ctx.fillStyle = 'rgba(20,16,38,.28)'; rr(ctx, cx - w / 2, cy - h / 2 + 10 * U, w, h, r); ctx.fill(); ctx.restore();
          rr(ctx, cx - w / 2, cy - h / 2, w, h, r);
          ctx.fillStyle = isGold ? '#FFD447' : '#FFFFFF'; ctx.fill();
          ctx.lineWidth = 6 * U; ctx.strokeStyle = isGold ? '#C78100' : (INKC || '#2A1B2E'); ctx.stroke();
          // gloss strip
          ctx.save(); rr(ctx, cx - w / 2 + 6 * U, cy - h / 2 + 6 * U, w - 12 * U, h * .38, r * .7);
          ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill(); ctx.restore();
          // left icon circle
          const iconR = h * .31, iconX = cx - w / 2 + h * .52;
          if (typeof UI.icon === 'function') {
            ctx.beginPath(); ctx.arc(iconX, cy, iconR * 1.15, 0, Math.PI * 2);
            ctx.fillStyle = o.icon === 'coin' ? '#FFF1B8' : '#3E7BFF'; ctx.fill();
            ctx.lineWidth = 5 * U; ctx.strokeStyle = INKC || '#2A1B2E'; ctx.stroke();
            UI.icon(ctx, o.icon || 'follower', iconX, cy, iconR * .82);
          }
          // number auto-fit inside [textLeft, textRight] with guaranteed margin from icon
          const textLeft = iconX + iconR * 1.15 + h * .22, textRight = cx + w / 2 - h * .24;
          const availW = Math.max(80 * U, textRight - textLeft), textCx = (textLeft + textRight) / 2;
          const maxTxt = finalStr.length >= str.length ? finalStr : str;
          let vfs = h * .46;
          ctx.font = `800 ${Math.round(vfs)}px "Lilita One", sans-serif`;
          const mw = ctx.measureText(maxTxt).width;
          if (mw > availW) vfs = Math.max(24 * U, vfs * (availW / mw));
          ctx.font = `400 ${Math.round(vfs)}px "Lilita One", sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = isGold ? '#4B2B00' : '#21192E';
          ctx.fillText(str, textCx, cy - (o.label ? h * .09 : 0));
          if (o.label) {
            ctx.font = `700 ${Math.round(Math.min(h * .18, 32 * U))}px "Fredoka", "Montserrat", sans-serif`;
            ctx.fillStyle = isGold ? '#734400' : '#6A6378';
            ctx.fillText(String(o.label).toUpperCase(), textCx, cy + h * .3);
          }
          ctx.restore();
          return;
        }
        // Pill counter: suppress top-edge-clipping +N/-N floaters when the pill is at the top of the frame
        if (yVal < H * .16 && o.plus === undefined) o = Object.assign({}, o, { plus: false });
      }
      return _counter0.call(this, ctx, lt, o);
    };
    UI._v18counter = true;
  }
  if (typeof UI !== 'undefined' && UI.meter && !UI._v18meter) {
    const _meter0 = UI.meter;
    UI.meter = function (ctx, lt, o = {}) {
      // Shift right-edge meter slightly inward and clamp labels clear of the star token
      if (typeof FORMAT !== 'undefined' && FORMAT === 'long' && o.x === undefined && (o.side || 'right') === 'right') {
        o = Object.assign({}, o, { x: W - 96 * U, scale: o.scale ?? .92, y0: o.y0 ?? H * .13, y1: o.y1 ?? H * .88 });
      }
      return _meter0.call(this, ctx, lt, o);
    };
    UI._v18meter = true;
  }
  }
  // copies of a cast member (pip2, pip3 ... mina2): the same look and persona, their own id (so only the speaking id moves its mouth)
  for (const base of ['pip', 'mina', 'mom', 'dad', 'leo']) for (let k = 2; k <= 9; k++) {
    const id = base + k;
    if (CP.CAST[base] && !CP.CAST[id]) CP.CAST[id] = CP.CAST[base];
    if (ACT.PERSONA && ACT.PERSONA[base] && !ACT.PERSONA[id]) ACT.PERSONA[id] = ACT.PERSONA[base];
  }
  hookActor(); hookBuild();
})();
