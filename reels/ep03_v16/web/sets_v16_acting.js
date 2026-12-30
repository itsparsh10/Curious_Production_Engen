// =====================================================================================
//  sets_v16_acting.js · V16 character acting layer. index.html loads it AFTER dress.js (it wraps the final
//  ACT.eval), so it calms the idle "life" layer and adds motivated, phased acting on top of every clip. It only
//  acts on actors that sets_studio.js marked for V16 (spec._v16: plans with "v16" in studio.json), so V15 plans render
//  exactly as before. Config: studio.json "v16": { "acting": { ... } } (defaults below).
//
//  1. Stability. Unmotivated head tilt and body lean are capped (the dress life layer tilted every spoken line by up
//     to ~6 deg and drifted the eyes at random). Face shots (giant_face, face_cu, mcu) get a tighter cap and eyes near
//     the centre. A beat lifts the cap while it plays: an expressive tilt must be motivated by an action.
//  2. Beats: anticipation -> action -> contact -> consequence -> reaction -> recovery, as additive envelopes on the
//     rig (squash, lean, head tilt / nod / turn, root offset). Card cast entry: "beats": [[t, kind, {dir, k, dur}]]
//     (t = shot seconds, dir = screen direction +1 right / -1 left: for a doer the direction it strikes, for a
//     receiver the direction the cause comes FROM; k = strength). Kinds:
//       act      wind back (squash + counter-lean) 0.16 s before t, strike toward dir at t, overshoot, settle  (doer)
//       hit      struck at t: snaps back, head whips, recovers with a damped spring                          (receiver)
//       knock    knocked back: hops away -dir * k * 180 px, lands with a squash and STAYS there              (receiver)
//       duck     squashes down and tucks the head for dur, then rises                                          (dodger)
//       startle  a small hop up and a stretch                                                                  (witness)
//       spin     spins on the spot (flips 14 x / s) for dur, then wobbles                                      (dizzy)
//       lean_in  leans toward dir and holds for dur                                                            (any)
//       dash     travels dx px over dur with a running bob, and stays there (works on rigs without legs: Button) (any)
//       nod, headshake, bounce (dur), slump                                                                    (any)
// =====================================================================================
var V16 = window.V16 = window.V16 || {};
(function () {
  'use strict';
  if (typeof ACT === 'undefined' || !ACT.eval) return;
  const CFG = V16.CFG = Object.assign({
    maxTilt: .055,      // rad: unmotivated head tilt on any shot (~3.2 deg)
    closeTilt: .02,     // rad: on face shots (~1.1 deg)
    maxLean: .035,      // rad: unmotivated body lean
    closeLean: .01,
    closeLook: .3,      // random eye darts on face shots are scaled by this
    breathe: .006,      // breathing squash amplitude (nobody freezes)
  }, (typeof window !== 'undefined' && window.V16_CONFIG && window.V16_CONFIG.acting) || {});
  const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const eo = x => 1 - Math.pow(1 - clamp(x), 3);
  const spring = (u, f = 3.2, z = .32) => u < 0 ? 0 : Math.exp(-z * TAU * f * u) * Math.cos(TAU * f * u);
  // one beat -> additive channels at shot time lt (dir = screen direction; the caller mirrors for flip)
  function beat(b, lt) {
    const [t0, kind, p = {}] = b, u = lt - t0, d = p.dir ?? 1, k = p.k ?? 1, dur = p.dur ?? .6, o = {};
    if (u < -.3) return null;
    switch (kind) {
      case 'act':
        if (u < 0) { const e = sm((u + .16) / .16); o.squash = .07 * k * e; o.lean = -d * .05 * k * e; o.headNod = .06 * k * e; }
        else if (u < 1.2) {   // the strike grows out of the wind-up over 2 frames (a hard switch popped the body and lifted a planted foot)
          const s = spring(Math.max(0, u - .06), 2.6, .3), e = sm(u / .07), w = 1 - e;   // forward peak ~2 frames after the word, then overshoot and settle
          o.squash = .07 * k * w - .05 * k * s * e; o.lean = -d * .05 * k * w + d * .07 * k * s * e; o.headNod = .06 * k * w - .05 * k * s * e; o.headTilt = -d * .04 * k * s * e;
        }
        break;
      case 'hit': {
        if (u < 0 || u > 1.4) break;
        const s = spring(u, 3, .3), a = eo(u / .08);
        o.lean = -d * .2 * k * s * a; o.headTilt = d * .09 * k * s * a; o.headNod = -.12 * k * s * a; o.squash = -.03 * k * a * Math.max(0, s);
        o.dx = -d * 34 * U * k * a * (1 - .4 * sm((u - .2) / .5));
        break;
      }
      case 'knock': {
        if (u < 0) break;
        const fly = clamp(u / .32), land = u - .32;
        o.dx = -d * 180 * U * k * eo(fly);
        o.dy = u < .32 ? -60 * U * k * Math.sin(Math.PI * fly) : 0;
        o.lean = -d * .26 * k * (u < .32 ? sm(u / .1) : spring(land, 2.2, .35));
        o.headTilt = d * .1 * k * (u < .5 ? 1 : spring(u - .5, 2, .4));
        if (land >= 0 && land < .25) o.squash = .1 * k * Math.sin(Math.PI * land / .25);
        break;
      }
      case 'duck': {
        if (u < 0 || u > dur + .35) break;
        const e = u < .08 ? sm(u / .08) : u < dur ? 1 : 1 - sm((u - dur) / .35);
        o.squash = .24 * k * e; o.headNod = .25 * k * e; o.dy = 22 * U * k * e;
        break;
      }
      case 'startle':
        if (u < 0 || u > .7) break;
        o.dy = u < .3 ? -55 * U * k * Math.sin(Math.PI * u / .3) : 0;
        o.squash = u < .3 ? -.06 * k : .07 * k * Math.max(0, spring(u - .3, 3, .4));
        o.headNod = -.08 * k * (1 - sm(u / .7));
        break;
      case 'spin':
        if (u < 0 || u > dur + .8) break;
        if (u < dur) { o.flipX = Math.floor(u * 14) % 2 === 1; o.headTurn = Math.sin(u * 44) * .5; }   // no squash: it lifted a planted foot
        else { const w = u - dur; o.lean = .08 * k * Math.sin(w * 9) * Math.exp(-w * 3); o.headTilt = .12 * k * Math.sin(w * 7) * Math.exp(-w * 2.5); }
        break;
      case 'lean_in': { if (u < 0 || u > dur + .3) break; const e = u < .25 ? sm(u / .25) : u < dur ? 1 : 1 - sm((u - dur) / .3); o.lean = d * .08 * k * e; o.headTilt = d * .06 * k * e; break; }
      case 'dash': if (u >= 0) { const e = clamp(u / dur); o.dx = (p.dx ?? 300) * U * (e < 1 ? e * e * (3 - 2 * e) : 1); if (e < 1) { o.dy = -Math.abs(Math.sin(u * 22)) * 10 * U; o.lean = Math.sign(p.dx ?? 1) * .08; } } break;   // travel dx px over dur and stay (any rig, the dog too)
      case 'nod': if (u >= 0 && u < .55) o.headNod = Math.sin(u * 18) * .22 * k * Math.exp(-u * 3); break;
      case 'headshake': if (u >= 0 && u < .7) o.headTurn = Math.sin(u * 22) * .35 * k * Math.exp(-u * 2.5); break;
      case 'bounce': if (u >= 0 && u < dur) { o.dy = -Math.abs(Math.sin(u * 9)) * 16 * U * k; o.squash = Math.sin(u * 18) * .02 * k; } break;
      case 'slump': if (u >= 0) { const e = sm(u / .4); o.squash = .05 * k * e; o.headNod = .22 * k * e; } break;
      default: return null;
    }
    return o;
  }
  V16.beat = beat;
  V16.CLOSE = new Set(['giant_face', 'face_cu', 'mcu']);
  V16.KINDS = ['act', 'hit', 'knock', 'duck', 'startle', 'spin', 'lean_in', 'dash', 'nod', 'headshake', 'bounce', 'slump'];
  const _ev = ACT.eval;
  ACT.eval = function (spec, lt, t = lt, others = {}) {
    const R = _ev(spec, lt, t, others);
    const V = spec && spec._v16;
    if (!V || !R || !R.opts) return R;
    const o = R.opts, close = !!V.close, S = v => (o.flip ? -v : v);
    // stability first: the base pose (clip + personality + idle life) is capped; motivated beats are added after it
    { const tl = close ? CFG.closeTilt : CFG.maxTilt, ln = close ? CFG.closeLean : CFG.maxLean;
      o.headTilt = clamp(o.headTilt || 0, -tl, tl); if (!o.tilt) o.lean = clamp(o.lean || 0, -ln, ln); }
    let free = false, dx = 0, dy = 0;
    for (const b of spec.beats || []) {
      const e = beat(b, lt); if (!e) continue;
      if (['squash', 'lean', 'headTilt', 'headNod', 'headTurn'].some(k => Math.abs(e[k] || 0) > 1e-3) || e.flipX) free = true;
      if (e.squash) o.squash = (o.squash || 0) + e.squash;
      if (e.lean) o.lean = (o.lean || 0) + S(e.lean);
      if (e.headTilt) o.headTilt = (o.headTilt || 0) + S(e.headTilt);
      if (e.headNod) o.headNod = (o.headNod || 0) + e.headNod;
      if (e.headTurn) o.headTurn = clamp((o.headTurn || 0) + e.headTurn, -1, 1);
      if (e.flipX) o.flip = !o.flip;
      dx += e.dx || 0; dy += e.dy || 0;
    }
    if (!free) o.squash = (o.squash || 0) + CFG.breathe * Math.sin(t * TAU / 3.1 + (spec.seed || 0));
    if (close && o.look && !spec.look && !spec.looks) o.look = [o.look[0] * CFG.closeLook, o.look[1] * CFG.closeLook];
    if (dx || dy) {
      o.x += dx; o.y += dy;
      const a = R.anchor = Object.assign({}, R.anchor); a.x += dx; a.headX += dx; a.y += dy; a.headY += dy;
    }
    for (const k of ['headTilt', 'lean', 'squash', 'headNod', 'headTurn']) if (!isFinite(o[k])) o[k] = 0;   // the dog rig has no arms or neck: clips can leave NaN
    R._v16free = free;
    return R;
  };
})();
