// =====================================================================================
//  sets_v16_studio.js · V16 studio hooks: listening, cause -> consequence, speed trails, subject-aware framing.
//  sets_studio.js calls these only for plans with "v16" in studio.json; V15 plans are untouched.
//
//  Card fields (all optional, all data):
//    "effects": [ { "type": ..., "at": shot seconds, ... } ]   a visible cause and its physical consequence
//       beamHit    { from, to | x,y, color, until }  beam from `from`'s eyes to the target; at +0.08 s the target
//                  reacts (react: duck | knock | hit | spin, default duck) and a burst lands where the beam hits
//       push       { from, to, k }                   `from` strikes (act), `to` is knocked back (knock)
//       shieldHit  { from, to }                       `from` (attacker) bounces off `to`'s shield: ripple + knock
//       knockback / recoil / duck / spin / startle  { who, dir, k, dur }   one character's physical reaction
//       scatter    { x, y | who | onObject, kind paper | books | coins | stars | feathers, n, dir, power }
//       impact     { x, y | who }                     a contact star (the moment of contact)
//       dust       { who }                            puffs at the feet (landing, skid)
//    "listen": false        no automatic listening for this card
//    "subject": "<id>"     the character the others react to (default cast[0])
//  Automatic (V16):
//    - listeners look at the subject and react with their own delay; the reaction face follows the card purpose
//    - the subject's gesture lands on the shot's first stressed word (an 'act' beat) on body shots
//    - a character running faster than 1200 px/s leaves an after-image trail with speed lines (the V14 chase)
//    - body shots keep the cast at a readable size (minimum on-screen height per template, config framing.minHeight)
// =====================================================================================
var V16 = window.V16 = window.V16 || {};
var STUDIO = window.STUDIO = window.STUDIO || {};
(function () {
  'use strict';
  const C0 = (typeof window !== 'undefined' && window.V16_CONFIG) || {};
  const FR = V16.FRAME = Object.assign({
    minHeight: { wide_establish: .36, title_card: .36, group: .4, full_body: .4, two_shot: .38, transformation: .38, high_overview: .17, crowd_ews: .13, chase_track: .24 },
  }, C0.framing || {});
  const REACT = { shock: 'shock', threat: 'worried', power: 'shock', joke: 'laugh', payoff: 'happy', reveal: 'shock', escalation: 'worried', reaction: 'shock', cta: 'happy', hook: 'shock', premise: 'shock', setup: 'happy', loop: 'shock', chase: 'shock' };
  const STARTLE = new Set(['shock', 'power', 'threat', 'reveal']);
  const ACTS = new Set(['joke', 'power', 'payoff', 'threat', 'shock', 'reveal', 'premise', 'hook', 'escalation', 'cta']);
  const BODY = new Set(['ms', 'two_shot', 'group', 'full_body', 'wide_establish', 'transformation', 'low_angle', 'title_card']);
  const REACT_BEAT = { duck: 'duck', knock: 'knock', hit: 'hit', spin: 'spin', startle: 'startle' };
  // the first stressed (coloured) caption word inside the shot, in shot seconds
  const keyTime = (s0, s1) => { const CH = typeof CHUNKS !== 'undefined' ? CHUNKS : []; const c = CH.find(c => c.s - s0 > .12 && c.s < s1 - .1 && c.key >= 0); return c ? c.s - s0 : .25; };
  // ---- per actor: beats from effects, listening, the subject's gesture on the stressed word
  STUDIO.v16actor = function (card, c, o, lt, H_) {
    o._v16 = { close: V16.CLOSE ? V16.CLOSE.has(card.template) : false, tpl: card.template };
    const beats = (c.beats || []).map(b => b.slice());
    const cast = card.cast || [], subj = card.subject || (cast[0] && cast[0].id);
    const dirTo = (a, b) => { const pa = H_.posOf(a), pb = H_.posOf(b); return pa && pb ? Math.sign(pb - pa) || 1 : 1; };
    const tk = keyTime(H_.s0, H_.s1);
    for (const e of card.effects || []) {
      const at = e.at ?? tk;
      if (['knockback', 'recoil', 'duck', 'spin', 'startle'].includes(e.type) && e.who === c.id)
        beats.push([at, { knockback: 'knock', recoil: 'hit' }[e.type] || e.type, { dir: e.dir ?? (e.from ? dirTo(c.id, e.from) : 1), k: e.k ?? 1, dur: e.dur }]);   // dir: toward the cause
      if (['beamHit', 'push', 'shieldHit'].includes(e.type)) {
        if (e.from === c.id) beats.push([at, 'act', { dir: e.to ? dirTo(c.id, e.to) : 1, k: e.k ?? 1 }]);
        const victim = e.type === 'shieldHit' ? e.from : e.to;
        if (victim === c.id) {
          const kind = REACT_BEAT[e.react] || (e.type === 'beamHit' ? 'duck' : 'knock');
          const dir = e.type === 'shieldHit' ? dirTo(e.from, e.to) : dirTo(e.to, e.from);         // receivers: dir points at the cause
          beats.push([at + .08, kind, { dir, k: e.k ?? 1, dur: e.dur ?? .5 }]);
        }
      }
    }
    // listening: the others look at the subject and react a beat later (persona react delay + .1 s)
    const multi = cast.length > 1 && card.listen !== false && !['split_screen', 'ots'].includes(card.template);
    if (multi && c.id !== subj) {
      if (!c.look && !c.looks && !o.looks) o.looks = [[0, subj]];
      const rf = c.react || REACT[card.purpose];
      if (!c.faces && rf && rf !== (c.face || 'happy')) o.faces = [[tk + .1, rf, 'react']];
      if (!c.beats && STARTLE.has(card.purpose)) beats.push([tk + .3, 'startle', { k: .9 }]);
      if (!c.beats && card.purpose === 'joke') beats.push([tk + .3, 'bounce', { k: .8, dur: .5 }]);
    }
    // the subject's gesture lands on the stressed word (anticipation, strike, overshoot, settle)
    if (c.id === subj && !c.beats && BODY.has(card.template) && ACTS.has(card.purpose) && !beats.some(b => b[1] === 'act')) {
      const other = cast.find(m => m.id !== c.id);
      beats.push([tk, 'act', { dir: other ? dirTo(c.id, other.id) : (c.flip ? -1 : 1), k: 1.2 }]);
    }
    if (beats.length) o.beats = beats;
    return o;
  };
  // ---- particles and marks (pure functions of time)
  const star = (ctx, x, y, r, a = 1) => { if (a <= 0 || r <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.beginPath(); for (let i = 0; i < 16; i++) { const g = i / 16 * TAU, rr = i % 2 ? r * .45 : r; ctx.lineTo(Math.cos(g) * rr, Math.sin(g) * rr); } ctx.closePath(); ctx.fillStyle = '#FFF6C9'; ctx.fill(); ctx.lineWidth = 5 * U; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore(); };
  V16.impact = (ctx, lt, t0, x, y, s = 1) => { const u = lt - t0; if (u < 0 || u > .35) return; star(ctx, x, y, (70 + 120 * Math.min(1, u / .08)) * U * s, 1 - Math.max(0, (u - .12) / .23)); };
  V16.dust = (ctx, lt, t0, x, y, s = 1) => {
    const u = lt - t0; if (u < 0 || u > .7) return;
    for (let i = 0; i < 6; i++) { const sd = hash1(i * 3.7 + t0), dir = i % 2 ? 1 : -1, k = Math.min(1, u / .5);
      ctx.save(); ctx.globalAlpha = .75 * (1 - u / .7); circle(ctx, x + dir * (30 + 90 * sd) * U * s * k, y - (6 + 40 * hash1(i + 9)) * U * s * k, (16 + 22 * k) * U * s); fillStroke(ctx, '#FFFFFF', 3 * U, rgba(INK, .5)); ctx.restore(); }
  };
  V16.scatter = (ctx, lt, t0, x, y, o = {}) => {
    const u = lt - t0; if (u < 0 || u > 2.2) return;
    const n = o.n || 14, kind = o.kind || 'paper', pw = (o.power || 1) * 900 * U, g = 1800 * U, s = o.s || 1;
    const cols = { paper: ['#FFFFFF', '#FFF6E0', '#EAF6FF'], books: ['#E8584F', '#4C7BF0', '#FFC93C', '#58C46B'], coins: ['#FFC93C', '#FFD95A'], stars: ['#FFD45C', '#FFFFFF'], feathers: ['#FFFFFF', '#FFE0EA'] }[kind] || ['#FFFFFF'];
    for (let i = 0; i < n; i++) {
      const h1 = hash1(i * 7.3 + t0 * 3), h2 = hash1(i * 2.9 + 5), ang = -Math.PI / 2 + (o.dir ? o.dir * .6 : 0) + (h1 - .5) * 2.2, sp = pw * (.45 + .55 * h2);
      const drag = kind === 'paper' || kind === 'feathers' ? .35 : 1, px = x + Math.cos(ang) * sp * u * (1 - .25 * u), py = y + Math.sin(ang) * sp * u + .5 * g * drag * u * u;
      const rot = (h1 - .5) * 14 * u + (kind === 'paper' ? Math.sin(u * 7 + i) * .6 : 0), a = Math.min(1, 3 * (2.2 - u));
      ctx.save(); ctx.globalAlpha = a; ctx.translate(px, py); ctx.rotate(rot);
      const w = (kind === 'books' ? 60 : kind === 'coins' ? 34 : 46) * U * s, hh = (kind === 'books' ? 46 : kind === 'coins' ? 34 : 58) * U * s;
      if (kind === 'coins') { circle(ctx, 0, 0, w / 2); fillStroke(ctx, cols[i % 2], 3 * U); }
      else if (kind === 'stars') { ctx.beginPath(); SETKIT.starPath(ctx, 0, 0, w * .5, .45, 0); fillStroke(ctx, cols[i % 2], 3 * U); }
      else { rrect(ctx, -w / 2, -hh / 2, w, hh, 4 * U); fillStroke(ctx, cols[i % cols.length], 3 * U); if (kind === 'paper') { ctx.beginPath(); for (let l = 1; l < 4; l++) { ctx.moveTo(-w * .32, -hh / 2 + l * hh / 4.2); ctx.lineTo(w * .32, -hh / 2 + l * hh / 4.2); } ctx.lineWidth = 2 * U; ctx.strokeStyle = '#9FC7FF'; ctx.stroke(); } }
      ctx.restore();
    }
  };
  // ---- the effects of a card, drawn in screen space (after the cast, before the UI)
  STUDIO.v16screen = function (card, ctx, lt, t, An, cam, H_) {
    const head = id => An[id] && toScreen(cam, An[id].headX, An[id].headY);
    const feet = id => An[id] && toScreen(cam, An[id].x ?? An[id].headX, An[id].y ?? FLOOR);
    const zs = cam.z || 1, tk = keyTime(H_.s0, H_.s1);
    for (const e of card.effects || []) {
      const at = e.at ?? tk;
      if (e.type === 'beamHit') {
        const a = An[e.from]; if (!a) continue;
        const tgt = e.to && head(e.to) ? head(e.to) : [(e.x ?? .9) * W, (e.y ?? .35) * H];
        const eyes = [-1, 1].map(s => toScreen(cam, a.headX + s * a.headW * .19, a.headY + a.headW * .06));
        const aim = [tgt[0], tgt[1] - (e.to ? An[e.to].headW * zs * (e.over ?? .9) : 0)];        // over the ducking head
        if (FX.beam) for (const p of eyes) FX.beam(ctx, lt, { t0: at, t1: e.until ?? at + .7, x0: p[0], y0: p[1], x1: aim[0], y1: aim[1], col: e.color || '#C58BFF', w: 26 * U * zs * .7 });
        if (FX.explosion) FX.explosion(ctx, lt, { t0: at + .1, x: aim[0], y: Math.max(aim[1], H * .12), size: 120 * U, flash: false });
        V16.impact(ctx, lt, at + .08, aim[0], aim[1], .7);
      } else if (e.type === 'push' || e.type === 'shieldHit') {
        const a = head(e.from), b = head(e.to); if (!a || !b) continue;
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 60 * U * zs];
        V16.impact(ctx, lt, at, m[0], m[1], 1);
        if (e.type === 'shieldHit' && FX.rings) FX.rings(ctx, lt, { t0: at, x: m[0], y: m[1], r1: 260 * U * zs, n: 2, col: e.color || '#5CB8FF' });
        const f = feet(e.type === 'shieldHit' ? e.from : e.to); if (f) V16.dust(ctx, lt, at + .32, f[0], f[1], zs);
      } else if (e.type === 'flyOut') {
        // objects leave their places on arcs and fly out of frame (eggs flying home): items [{prop, opts, w, from: [dx, height] world px from the centre / floor, to: [x, y] screen fractions}]
        const u = lt - at, d = e.dur ?? .8;
        if (u >= -.0) for (const [j, it] of (e.items || []).entries()) {
          const k = clamp((u - (it.delay ?? j * .08)) / d); const p0 = toScreen(cam, CX + it.from[0] * U, FLOOR - it.from[1] * U), p1 = [(it.to || [j % 2 ? 1.2 : -.2, -.1])[0] * W, (it.to || [0, -.1])[1] * H];
          if (k >= 1) continue; const ek = k * k, x = lerp(p0[0], p1[0], ek), y = lerp(p0[1], p1[1], ek) - Math.sin(Math.PI * k) * H * .12, s = (it.w || 80) * U * zs * (1 + .3 * k);
          if (k > 0 && FX.speedLines === undefined) {} if (k > 0) { ctx.save(); ctx.globalAlpha = .35; for (let q = 1; q <= 3; q++) { const kq = Math.max(0, k - q * .05), eq = kq * kq; circle(ctx, lerp(p0[0], p1[0], eq), lerp(p0[1], p1[1], eq) - Math.sin(Math.PI * kq) * H * .12 - s * .45, s * (.35 - q * .07)); ctx.fillStyle = '#FFFFFF'; ctx.fill(); } ctx.restore(); }
          ctx.save(); ctx.translate(x, y); ctx.rotate(k * 6 * (j % 2 ? 1 : -1)); if (PROP[it.prop || 'egg']) PROP[it.prop || 'egg'](Object.assign({ t }, it.opts || {}))(ctx, s); ctx.restore();
        }
      } else if (e.type === 'knockback') { const f = feet(e.who); if (f) V16.dust(ctx, lt, at + .32, f[0], f[1], zs); }
      else if (e.type === 'dust') { const f = feet(e.who); if (f) V16.dust(ctx, lt, at, f[0], f[1], zs); }
      else if (e.type === 'impact') { const p = e.who ? head(e.who) : [(e.x ?? .5) * W, (e.y ?? .4) * H]; if (p) V16.impact(ctx, lt, at, p[0], p[1], e.s ?? 1); }
      else if (e.type === 'spin') { const p = head(e.who); if (p && FX.symbol && lt > at + (e.dur ?? .6)) FX.symbol(ctx, lt, { kind: 'dizzy', t0: at + (e.dur ?? .6), x: p[0], y: p[1] - An[e.who].headW * zs * .6, s: An[e.who].headW * zs, dur: 1.2 }); }
      else if (e.type === 'scatter') {
        let p = null;
        if (e.who && An[e.who]) p = head(e.who); else if (e.onObject && H_.ow) p = toScreen(cam, H_.ow[0], H_.ow[1]); else p = [(e.x ?? .5) * W, (e.y ?? .55) * H];
        if (p) V16.scatter(ctx, lt, at, p[0], p[1], { kind: e.kind, n: e.n, dir: e.dir, power: e.power, s: zs * (e.s ?? 1) });
      }
    }
    // speed trails: a character running faster than 1200 px/s leaves after-images and parallel speed lines
    for (const sp of H_.actors || []) {
      const run = (sp.do || []).find(d => d[1] === 'run' && d[2] && d[2].to !== undefined);
      if (!run) continue;
      const dist = Math.abs(run[2].to - sp.x), dur = run[2].dur ?? 1, v = dist / Math.max(.2, dur) / U;
      if (v < 1200 || lt < run[0] || lt > run[0] + dur + .05) continue;
      if (FX.speedLines) FX.speedLines(ctx, lt, { kind: 'parallel', x: CX, y: CY, angle: 0, alpha: .55 });
      for (let j = 4; j >= 1; j--) { const tt = Math.max(0, lt - j * .06), e = ACT.eval(sp, tt, t - lt + tt); ctx.save(); applyCam(ctx, cam, 1); ctx.globalAlpha = .055 * (5 - j); CP.draw(ctx, e.opts); ctx.restore(); }   // faint: the runner stays readable
    }
  };
  // ---- subject-aware framing: the V15 room framing, then a minimum on-screen size for the cast on body shots
  STUDIO.v16frame = function (card, tplOut) {
    const cfg = Object.assign({}, FR.minHeight, ((window.V16_CONFIG || {}).framing || {}).minHeight || {});   // shots.js loads after this file
    const o = SHOTKIT.v15(card, tplOut), mh = cfg[card.template], cm = card.camera || {};
    if (!mh || cm.raw || cm.z !== undefined || typeof o.cam !== 'function') return o;
    const ids = (card.cast || []).map(c => c.id), f = o.cam;
    return Object.assign({}, o, { cam: (lt, A) => {
      const c = f(lt, A), as = ids.map(i => A[i]).filter(Boolean); if (!as.length) return c;
      const h = Math.max(...as.map(a => (a.y ?? FLOOR) - a.headY + a.headW * .62)), z0 = c.z || 1;   // feet to the top of the head if (!h || h * z0 >= mh * H) return c;
      const xs = as.map(a => a.headX), mx = (Math.min(...xs) + Math.max(...xs)) / 2, span = Math.max(...xs) - Math.min(...xs) + Math.max(...as.map(a => a.headW)) * 1.3;
      const z = Math.max(z0, Math.min(mh * H / h, z0 * 1.6, W * .84 / Math.max(1, span))), fy = Math.max(...as.map(a => a.y ?? FLOOR)), sy = CY + (fy - c.y) * z0;   // every face stays inside the width
      let y = fy - (Math.min(sy, H * .9) - CY) / z;
      const top = Math.min(...as.map(a => a.headY - a.headW * .62)), ty = CY + (top - y) * z;
      if (ty < H * .13) y = top - (H * .13 - CY) / z;
      return CAM.base({ x: lerp(c.x, mx, .5), y, z });
    } });
  };
})();
