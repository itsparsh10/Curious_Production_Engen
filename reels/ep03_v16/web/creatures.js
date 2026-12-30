// =====================================================================================
//  CREATURES (V11 Phase 5, brought forward for the first original Short). Original living objects in the house look:
//  INK outlines, soft top-to-bottom gradients, one gloss streak, cast-style googly eyes. Every function is a pure
//  function of time (frames render out of order and in parallel).
//
//  CREATURE.make(type, o) -> spec   o: { id, x, y (feet / floor line), s (body width px), flip, seed,
//        do: [[t, action, opts], ...], faces: [[t, face], ...], look: [[t, [x, y] | null], ...], wake: t }
//    actions: 'dormant' (an ordinary object: no eyes, no legs) | 'wake' {dur} (eyes open, legs grow) | 'idle'
//             | 'walk' / 'run' {to, dur} (the type's own gait, planted feet) | 'hop' {to, h, dur} | 'react' {kind, dur}
//             | 'follow' {at: t => [x, y], legs} (rides a hand or a mouth: the position comes from a function)
//    faces: happy smile grin shock scared sleepy smug cheer worried blank
//  CREATURE.eval(spec, t) -> { x, y, legs, eyes, face, squash, lean, feet: [[x, y, lift], [x, y, lift]], look, bob }
//  CREATURE.draw(ctx, spec, t, o)    draws it in world space (call after applyCam), o: { shadow: true }
//  CREATURE.stitch(ctx, spec, t, t0, dur, o)   the gold running stitch that sews a snack to life: travels round the
//        body outline from o.from (a fingertip or a mouth point) and closes the lap at t0 + dur
//  CREATURE.swarm(o) -> [spec...]   many small creatures of one type seeded along a path (o: { type, n, seed, x0, x1,
//        y, s, t0, t1, from: [x, y], spread }): each has its own size, start, speed and face
//  CREATURE.TYPES   the body builders: cracker (scurries), popcorn (hops), sandwich (stomps, tall), strawberry (wobbles)
// =====================================================================================
var CREATURE = window.CREATURE = window.CREATURE || {};
(() => {
  const C = CREATURE;
  const GOLD = '#FFC62E', THREAD_DARK = '#A8741A';
  // ---------- body types: silhouette, colours, legs and the gait each one moves with ----------
  C.TYPES = {
    cracker: { ratio: .82, legs: 2, gait: 'scurry', stride: .42, speed: 2.4, legH: .42, legW: .13, gap: .2, eyeY: .38, eyeX: .2, eyeR: .14, mouthY: .66, col: '#F2B24E', persona: 'nervous' },
    popcorn: { ratio: .9, legs: 2, gait: 'hop', stride: .9, speed: 2.2, legH: .32, legW: .11, gap: .16, eyeY: .45, eyeX: .17, eyeR: .15, mouthY: .7, col: '#FFF3D1', persona: 'excited' },
    sandwich: { ratio: 1.55, legs: 2, gait: 'stomp', stride: .55, speed: .75, legH: .5, legW: .16, gap: .24, eyeY: .16, eyeX: .19, eyeR: .1, mouthY: .3, col: '#E9B26B', persona: 'sleepy' },
    strawberry: { ratio: 1.08, legs: 0, gait: 'wobble', stride: .6, speed: 1.2, legH: 0, legW: 0, gap: 0, eyeY: .48, eyeX: .17, eyeR: .14, mouthY: .7, col: '#E8424F', persona: 'tiny' },
  };
  C.make = (type, o = {}) => Object.assign({ type, id: o.id || type, x: 0, y: FLOOR, s: 80 * U, flip: false, seed: 1, do: [[0, 'idle']], faces: [[0, 'happy']], look: [] }, o, { creature: true });
  const kfAt = (list, t, d) => { let v = d; for (const e of list || []) if (t >= e[0]) v = e[1]; return v; };
  const smoothK = k => k * k * (3 - 2 * k);
  // ---------- one pure evaluation of a creature at time t ----------
  C.eval = (spec, t) => {
    const T = C.TYPES[spec.type], acts = (spec.do || []).slice().sort((a, b) => a[0] - b[0]), s = spec.s;
    let x = spec.x, y = spec.y, legs = 1, eyes = 1, squash = 0, lean = 0, bob = 0, dir = spec.flip ? -1 : 1, moving = false;
    let feet = null, follow = null, wakeK = 1;
    const dormant0 = acts.length && acts[0][1] === 'dormant';
    if (dormant0) { legs = 0; eyes = 0; wakeK = 0; }
    const gap = T.gap * s, rest = () => [[x - gap, y, 0], [x + gap, y, 0]];
    for (let i = 0; i < acts.length; i++) {
      const [t0, name, p = {}] = acts[i], t1 = acts[i + 1] ? acts[i + 1][0] : Infinity;
      if (t < t0) break;
      const lt = t - t0;
      if (name === 'dormant') { legs = 0; eyes = 0; wakeK = 0; }
      else if (name === 'wake') {
        const d = p.dur ?? .6, k = clamp(lt / d); wakeK = k;
        eyes = smoothK(clamp((k - .15) / .3)); legs = p.legs === false ? 0 : backOut(clamp((k - .35) / .65));
        squash = Math.sin(clamp(k / .5) * Math.PI) * -.12 + (k > .5 ? Math.sin((k - .5) * 9) * .06 * (1 - k) : 0);
      } else if (name === 'follow') {
        follow = p.at; legs = p.legs ?? legs;
      } else if (name === 'walk' || name === 'run' || name === 'hop') {
        const to = p.to ?? x, D = to - x, adx = Math.abs(D), sp = (T.speed * (name === 'run' ? 1.7 : 1)) * s;
        const d = p.dur ?? Math.max(.25, adx / sp);
        const u = name === 'hop' ? clamp(lt / d) : easeInOut(clamp(lt / d)), dist = u * adx;
        if (Math.abs(D) > 1) dir = Math.sign(D);
        const gait = name === 'hop' ? 'hop' : T.gait;
        const bx = x + dir * dist;
        moving = lt < d;
        if (gait === 'hop' || gait === 'wobble') {
          const n = Math.max(1, Math.round(adx / (T.stride * s * (name === 'hop' ? 2.2 : 1)))), seg = 1 / n, j = Math.min(n - 1, Math.floor(u / seg)), k = (u - j * seg) / seg;
          const hh = (p.h ?? (gait === 'hop' ? .9 : .12) * s) * (moving ? 1 : 0);
          bob = -Math.sin(k * Math.PI) * hh;
          squash = moving ? (k < .12 ? .18 * (1 - k / .12) : k > .88 ? .2 * ((k - .88) / .12) : -.1 * Math.sin(k * Math.PI)) : 0;
          if (gait === 'wobble') { lean = Math.sin(u * n * Math.PI * 2) * .18 * (moving ? 1 : 0); squash *= .4; }
          x = bx; feet = [[x - gap, y + bob, 0], [x + gap, y + bob, 0]];
        } else {
          // planted-foot gait: alternate steps, the swing foot moves, the planted one never slides; the last two steps
          // bring both feet back to rest, so a walk always ends in a stance
          const stride = T.stride * s * (name === 'run' ? 1.25 : 1), N = Math.max(2, Math.ceil(adx / stride)), L = adx / N;
          const plant = [x - gap, x + gap], fx = [plant[0], plant[1]], lift = [0, 0];
          const j = Math.min(N - 1, Math.floor(dist / Math.max(1e-6, L))), local = L ? clamp((dist - j * L) / L) : 1;
          for (let q = 0; q < j; q++) { const m = q % 2, end = x + dir * (q + 1) * L; plant[m] = (q >= N - 2 ? end : end + dir * L * .5) + (m ? gap : -gap); }
          for (let m = 0; m < 2; m++) fx[m] = plant[m];
          if (moving || dist < adx) {
            const m = j % 2, end = x + dir * (j + 1) * L, nxt = (j >= N - 2 ? end : end + dir * L * .5) + (m ? gap : -gap);
            fx[m] = lerp(plant[m], nxt, smoothK(local)); lift[m] = Math.sin(local * Math.PI) * s * (T.gait === 'stomp' ? .22 : .16);
          }
          if (!moving) { fx[0] = bx - gap; fx[1] = bx + gap; lift[0] = lift[1] = 0; }
          x = bx; feet = [[fx[0], y, lift[0]], [fx[1], y, lift[1]]];
          if (T.gait === 'stomp') { const k = local; bob = moving ? (k < .25 ? (k / .25) * .05 * s : -.06 * s * Math.sin((k - .25) / .75 * Math.PI)) : 0; squash = moving ? (k < .2 ? .1 * (1 - k / .2) : 0) : 0; lean = moving ? dir * .05 : 0; }
          else { bob = moving ? -Math.abs(Math.sin(local * Math.PI)) * .06 * s : 0; lean = moving ? dir * .1 : 0; }
        }
        if (!moving && t < t1) { feet = null; }
      } else if (name === 'react') {
        const d = p.dur ?? .5, k = clamp(lt / d);
        if (p.kind === 'cheer') { bob = -Math.abs(Math.sin(lt * 9)) * .25 * s * (1 - k * .5); squash = -.08 * Math.sin(lt * 18); }
        else if (p.kind === 'shiver') { lean = Math.sin(lt * 40) * .06 * (1 - k); }
        else { squash = Math.sin(k * Math.PI) * -.22 * (1 - k * .3); bob = -Math.sin(k * Math.PI) * .2 * s; }
      }
      if (t >= t1 && name !== 'dormant' && name !== 'wake' && name !== 'follow' && name !== 'react') {
        // carry the end position into the next action
        if (name === 'walk' || name === 'run' || name === 'hop') { x = (p.to ?? x); bob = 0; squash = 0; lean = 0; feet = null; }
      } else if (t >= t1) { squash = 0; bob = 0; if (name === 'follow') follow = null; }
    }
    if (follow) { const q = follow(t); x = q[0]; y = q[1]; feet = null; }
    // idle life: breathing squash and a slow sway, never fully still once awake
    if (eyes > .5 && !moving) { squash += Math.sin(t * 2.6 + spec.seed) * .025; lean += Math.sin(t * 1.3 + spec.seed * 2) * .025; }
    const face = kfAt(spec.faces, t, 'happy'), look = kfAt(spec.look, t, null);
    // blink every ~2.5-4 s (deterministic from the seed), 0.12 s
    const per = 2.6 + hash1(spec.seed * 7.1) * 1.4, ph = ((t + hash1(spec.seed) * per) % per);
    const blink = ph < .12 ? 1 - Math.abs(ph - .06) / .06 : 0;
    return { x, y, legs, eyes: eyes * (1 - blink * .95), wake: wakeK, face, squash, lean, bob, feet: feet || [[x - gap, y, 0], [x + gap, y, 0]], look, dir, moving };
  };
  function easeInOut(k) { return k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  function backOut(k) { const c = 1.6; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); }
  // ---------- outline of each body (for the stitch and for hit boxes), in body space: bottom centre at (0, 0) ----------
  C.outline = (type, s) => {
    const T = C.TYPES[type], w = s, h = s * T.ratio, pts = [];
    if (type === 'popcorn') { for (let i = 0; i <= 36; i++) { const a = i / 36 * TAU, r = .5 + .07 * Math.sin(a * 5); pts.push([Math.cos(a) * w * r, -h * .5 + Math.sin(a) * h * r]); } }
    else if (type === 'strawberry') { for (let i = 0; i <= 36; i++) { const a = i / 36 * TAU; pts.push([Math.sin(a) * w * .5, -h * .48 - Math.cos(a) * h * .5]); } }
    else { const r = w * (type === 'sandwich' ? .22 : .16); const x0 = -w / 2, x1 = w / 2, y0 = -h, y1 = 0;
      const corner = (cx, cy, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + i / 6 * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
      corner(x1 - r, y0 + r, -Math.PI / 2); corner(x1 - r, y1 - r, 0); corner(x0 + r, y1 - r, Math.PI / 2); corner(x0 + r, y0 + r, Math.PI); pts.push(pts[0]); }
    return pts;
  };
  // ---------- drawing ----------
  const fillPath = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); };
  const grad = (ctx, y0, y1, col) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, lighten(col, .1)); g.addColorStop(1, darken(col, .1)); return g; };
  const ink = col => (typeof CP !== 'undefined' && CP.inkOf) ? CP.inkOf(col) : INK;
  const BODY = {
    cracker(ctx, s, st, T) {
      const w = s, h = s * T.ratio, lw = Math.max(2, s * .045);
      // scalloped square cracker with docking holes
      ctx.beginPath(); const n = 6;
      for (let side = 0; side < 4; side++) for (let i = 0; i < n; i++) {
        const k = (i + .5) / n, bump = s * .035;
        const pt = side === 0 ? [-w / 2 + k * w, -h - bump] : side === 1 ? [w / 2 + bump, -h + k * h] : side === 2 ? [w / 2 - k * w, bump] : [-w / 2 - bump, -k * h];
        const pt0 = side === 0 ? [-w / 2 + i / n * w, -h] : side === 1 ? [w / 2, -h + i / n * h] : side === 2 ? [w / 2 - i / n * w, 0] : [-w / 2, -i / n * h];
        i || side ? ctx.lineTo(...pt0) : ctx.moveTo(...pt0); ctx.quadraticCurveTo(pt[0], pt[1], ...(side === 0 ? [-w / 2 + (i + 1) / n * w, -h] : side === 1 ? [w / 2, -h + (i + 1) / n * h] : side === 2 ? [w / 2 - (i + 1) / n * w, 0] : [-w / 2, -(i + 1) / n * h]));
      }
      ctx.closePath(); ctx.fillStyle = grad(ctx, -h, 0, T.col); ctx.fill(); ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.strokeStyle = ink(T.col); ctx.stroke();
      ctx.fillStyle = darken(T.col, .22);
      for (const [hx, hy] of [[-.3, -.2], [.3, -.2], [0, -.12], [-.3, -.55], [.3, -.55], [0, -.86], [-.3, -.88], [.3, -.88]]) { ctx.beginPath(); ctx.arc(hx * w, hy * h, s * .03, 0, TAU); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.35)'; rrect(ctx, -w * .38, -h * .93, w * .5, s * .06, s * .03); ctx.fill();
    },
    popcorn(ctx, s, st, T) {
      const w = s, h = s * T.ratio, lw = Math.max(1.6, s * .05), seed = st.seed || 1;
      const puffs = [[0, -.55, .34], [-.24, -.42, .27], [.24, -.44, .28], [-.12, -.75, .25], [.15, -.74, .24], [0, -.24, .26]];
      ctx.lineWidth = lw; ctx.strokeStyle = ink('#E8C77A');
      for (const pass of [0, 1]) for (const [px, py, pr] of puffs) {
        const j = hash1(seed * 3 + px * 7 + py * 11) * .06;
        ctx.beginPath(); ctx.arc(px * w, py * h, (pr + j) * w, 0, TAU);
        if (pass === 0) ctx.stroke(); else { ctx.fillStyle = grad(ctx, (py - pr) * h, (py + pr) * h, T.col); ctx.fill(); }
      }
      ctx.fillStyle = 'rgba(244,190,70,.55)'; ctx.beginPath(); ctx.ellipse(0, -h * .12, w * .2, h * .1, 0, 0, TAU); ctx.fill();   // the buttery hull
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-w * .12, -h * .78, w * .09, h * .05, -.5, 0, TAU); ctx.fill();
    },
    sandwich(ctx, s, st, T) {
      const w = s, h = s * T.ratio, lw = Math.max(2.2, s * .03);
      const layer = (y0, y1, col, shape) => {
        ctx.save(); ctx.beginPath();
        if (shape === 'dome') { ctx.moveTo(-w / 2, y1); ctx.lineTo(-w / 2, y0 + (y1 - y0) * .45); ctx.quadraticCurveTo(-w / 2, y0, 0, y0); ctx.quadraticCurveTo(w / 2, y0, w / 2, y0 + (y1 - y0) * .45); ctx.lineTo(w / 2, y1); ctx.closePath(); }
        else if (shape === 'wave') { ctx.moveTo(-w * .55, y0); for (let i = 0; i <= 10; i++) ctx.quadraticCurveTo(-w * .55 + (i - .5) / 10 * w * 1.1, y1 + (i % 2 ? 0 : (y1 - y0) * .6), -w * .55 + i / 10 * w * 1.1, y1); ctx.lineTo(w * .55, y0); ctx.closePath(); }
        else rrect(ctx, -w * .5, y0, w, y1 - y0, (y1 - y0) * .35);
        ctx.fillStyle = grad(ctx, y0, y1, col); ctx.fill(); ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.strokeStyle = ink(col); ctx.stroke(); ctx.restore();
      };
      layer(-h * .16, 0, '#E3A75E', 'block');                        // bottom bread
      layer(-h * .3, -h * .18, '#F06A4F', 'block');                  // tomato
      ctx.fillStyle = '#FFD84A'; ctx.strokeStyle = ink('#FFD84A'); ctx.lineWidth = lw;   // cheese corners that droop
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * w * .2, -h * .33); ctx.lineTo(sx * w * .58, -h * .33); ctx.lineTo(sx * w * .5, -h * .22); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      layer(-h * .38, -h * .3, '#FFD84A', 'block');                  // cheese
      layer(-h * .5, -h * .37, '#7BCB5A', 'wave');                   // lettuce
      layer(-h * 1, -h * .48, '#EDB46C', 'dome');                    // top bread (the face lives here)
      ctx.fillStyle = 'rgba(255,255,255,.7)'; for (const [sx, sy] of [[-.22, -.9], [.05, -.94], [.25, -.86], [-.05, -.83]]) { ctx.beginPath(); ctx.ellipse(sx * w, sy * h, s * .025, s * .012, .4, 0, TAU); ctx.fill(); }   // sesame
      ctx.fillStyle = 'rgba(255,255,255,.3)'; rrect(ctx, -w * .38, -h * .95, w * .3, s * .04, s * .02); ctx.fill();
      // Dad's toothpick flag
      const fx = w * .18, fy = -h * 1.0;
      ctx.strokeStyle = '#B98A55'; ctx.lineWidth = lw * .9; ctx.beginPath(); ctx.moveTo(fx, fy + h * .1); ctx.lineTo(fx, fy - h * .16); ctx.stroke();
      ctx.fillStyle = '#22C46E'; ctx.strokeStyle = ink('#22C46E'); ctx.beginPath(); ctx.moveTo(fx, fy - h * .16); ctx.lineTo(fx + w * .26, fy - h * .12); ctx.lineTo(fx, fy - h * .07); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.font = `${Math.round(s * .07)}px "${typeof TITLE !== 'undefined' ? TITLE : 'Lilita One'}"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('DAD', fx + w * .1, fy - h * .115);
    },
    strawberry(ctx, s, st, T) {
      const w = s, h = s * T.ratio, lw = Math.max(1.8, s * .05);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-w * .62, -h * .25, -w * .6, -h * .86, -w * .2, -h * .9); ctx.quadraticCurveTo(0, -h * .95, w * .2, -h * .9);
      ctx.bezierCurveTo(w * .6, -h * .86, w * .62, -h * .25, 0, 0); ctx.closePath();
      ctx.fillStyle = grad(ctx, -h, 0, T.col); ctx.fill(); ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.strokeStyle = ink(T.col); ctx.stroke();
      if (st.bitten) { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; for (const [bx, by, br] of [[w * .38, -h * .62, w * .17], [w * .3, -h * .42, w * .14]]) { ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill(); } ctx.restore();
        ctx.fillStyle = '#FFD0D4'; ctx.strokeStyle = ink(T.col); ctx.lineWidth = lw * .7; ctx.beginPath(); ctx.arc(w * .38, -h * .62, w * .17, Math.PI * .55, Math.PI * 1.45); ctx.stroke(); }
      ctx.fillStyle = '#FFE59A'; for (let i = 0; i < 11; i++) { const a = hash1(i * 3.1 + 2), b = hash1(i * 5.7 + 1); ctx.beginPath(); ctx.ellipse((a - .5) * w * .7, -h * (.2 + b * .55), s * .02, s * .032, 0, 0, TAU); ctx.fill(); }
      // leaf cap (flaps when awake)
      const flap = Math.sin((st.t || 0) * 14) * .25 * st.eyes;
      ctx.fillStyle = '#4FB548'; ctx.strokeStyle = ink('#4FB548'); ctx.lineWidth = lw * .8;
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * .55 + (i % 2 ? flap : -flap); ctx.beginPath(); ctx.ellipse(Math.cos(a) * w * .16, -h * .92 + Math.sin(a) * h * .08, w * .16, w * .06, a, 0, TAU); ctx.fill(); ctx.stroke(); }
    },
  };
  const FACE = {
    happy: ['open', 'smile'], smile: ['open', 'smile'], grin: ['open', 'grin'], shock: ['wide', 'o'], scared: ['wide', 'wavy'], sleepy: ['half', 'o'],
    smug: ['half', 'smirk'], cheer: ['happy', 'grin'], worried: ['open', 'wavy'], blank: ['open', 'flat'], yawn: ['closed', 'yawn'],
  };
  function drawFace(ctx, spec, st, T) {
    const s = spec.s, h = s * T.ratio, [eyesK, mouth] = FACE[st.face] || FACE.happy, lw = Math.max(1.6, s * .035);
    const ey = -h * (1 - T.eyeY), r = s * T.eyeR * (eyesK === 'wide' ? 1.15 : 1);
    const lk = st.look ? [clamp((st.look[0] - st.x) / (s * 3), -1, 1), clamp((st.look[1] - (st.y - h * .6)) / (s * 3), -1, 1)] : [st.dir * .25, 0];
    for (const sx of [-1, 1]) {
      const ex = sx * s * T.eyeX;
      if (st.eyes < .15 || eyesK === 'closed' || eyesK === 'happy') {
        ctx.strokeStyle = INK; ctx.lineWidth = lw * 1.2; ctx.lineCap = 'round'; ctx.beginPath();
        if (eyesK === 'happy') ctx.arc(ex, ey + r * .3, r * .6, Math.PI * 1.15, Math.PI * 1.85); else ctx.arc(ex, ey, r * .6, Math.PI * .15, Math.PI * .85);
        ctx.stroke(); continue;
      }
      const ry = r * (eyesK === 'half' ? .55 : 1) * st.eyes;
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.ellipse(ex, ey, r, Math.max(1, ry), 0, 0, TAU); ctx.fill();
      ctx.lineWidth = r * .22; ctx.strokeStyle = INK; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.ellipse(ex, ey, r, Math.max(1, ry), 0, 0, TAU); ctx.clip();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(ex + lk[0] * r * .35, ey + lk[1] * r * .3, r * (eyesK === 'wide' ? .38 : .48), 0, TAU); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(ex + lk[0] * r * .35 - r * .16, ey + lk[1] * r * .3 - r * .18, r * .16, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (st.eyes < .05 && spec.type !== 'sandwich') return;          // a dormant snack has no mouth either
    const my = -h * (1 - T.mouthY), mw = s * (spec.type === 'sandwich' ? .2 : .16), open = st.mouthOpen || 0;
    ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (st.eyes < .05) return;
    if (mouth === 'smile' && !open) { ctx.beginPath(); ctx.arc(0, my - mw * .35, mw * .7, Math.PI * .2, Math.PI * .8); ctx.stroke(); }
    else if (mouth === 'flat' && !open) { ctx.beginPath(); ctx.moveTo(-mw * .5, my); ctx.lineTo(mw * .5, my); ctx.stroke(); }
    else if (mouth === 'smirk' && !open) { ctx.beginPath(); ctx.moveTo(-mw * .5, my); ctx.quadraticCurveTo(mw * .2, my + mw * .3, mw * .6, my - mw * .2); ctx.stroke(); }
    else if (mouth === 'wavy' && !open) { ctx.beginPath(); ctx.moveTo(-mw * .6, my); for (let i = 1; i <= 4; i++) ctx.quadraticCurveTo(-mw * .6 + (i - .5) * mw * .3, my + (i % 2 ? -1 : 1) * mw * .18, -mw * .6 + i * mw * .3, my); ctx.stroke(); }
    else {
      const oh = mouth === 'o' || mouth === 'yawn' ? mw * (.5 + open * .5) * (mouth === 'yawn' ? 1.6 : 1) : mw * (.45 + open * .5);
      ctx.fillStyle = '#5A1E2A'; ctx.beginPath();
      if (mouth === 'grin' || mouth === 'cheer') { ctx.moveTo(-mw * .7, my - oh * .2); ctx.quadraticCurveTo(0, my - oh * .35, mw * .7, my - oh * .2); ctx.quadraticCurveTo(mw * .5, my + oh, 0, my + oh); ctx.quadraticCurveTo(-mw * .5, my + oh, -mw * .7, my - oh * .2); }
      else ctx.ellipse(0, my, mw * (mouth === 'yawn' ? .5 : .4), oh * .6, 0, 0, TAU);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FF7A8A'; ctx.beginPath(); ctx.ellipse(0, my + oh * .35, mw * .25, oh * .18, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,120,140,.28)'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * s * (T.eyeX + .13), ey + r * 1.25, s * .06, s * .035, 0, 0, TAU); ctx.fill(); }
  }
  C.draw = (ctx, spec, t, o = {}) => {
    const T = C.TYPES[spec.type], st = Object.assign(C.eval(spec, t), { seed: spec.seed, t, bitten: spec.bitten && (typeof spec.bitten !== 'number' || t >= spec.bitten) });
    st.mouthOpen = spec.mouth ? spec.mouth(t) : 0;
    const s = spec.s, h = s * T.ratio, legH = T.legH * s * st.legs, bodyY = st.y - legH + st.bob;
    ctx.save();
    if (o.shadow !== false && !(spec.do || []).some(a => a[1] === 'follow' && t >= a[0])) {
      const lift = Math.max(0, st.y - (bodyY + legH)); ctx.fillStyle = `rgba(42,31,36,${.18 * (1 - Math.min(.7, lift / (s * 2)))})`;
      ctx.beginPath(); ctx.ellipse(st.x, st.y + 2 * U, s * .55, s * .1, 0, 0, TAU); ctx.fill();
    }
    // legs: rigid blocks from the body bottom to the planted (or swinging) foot, shoes drawn last
    if (st.legs > .02 && T.legs) {
      const lw = Math.max(1.6, s * .035), legW = T.legW * s;
      st.feet.forEach(([fx, fy, lift], k) => {
        const hx = st.x + (k ? 1 : -1) * T.gap * s * .9, hy = bodyY - s * .02, footY = fy - lift + (st.feet === null ? 0 : 0);
        const fyy = Math.min(footY, st.y);
        ctx.strokeStyle = ink('#3A2A22'); ctx.lineWidth = legW + lw * 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(lerp(hx, fx, st.legs), lerp(hy, fyy - legW * .3, st.legs)); ctx.stroke();
        ctx.strokeStyle = spec.type === 'sandwich' ? '#7FB24A' : darken(T.col, .35); ctx.lineWidth = legW; ctx.stroke();
        const sx = lerp(hx, fx, st.legs), sy = lerp(hy, fyy, st.legs);
        ctx.fillStyle = spec.type === 'sandwich' ? '#2F6BFF' : '#FFFFFF'; ctx.strokeStyle = INK; ctx.lineWidth = lw;
        rrect(ctx, sx - legW * .9 + (k ? legW * .3 : -legW * .3), sy - legW * .7, legW * 1.8, legW * .8, legW * .35); ctx.fill(); ctx.stroke();
      });
    }
    // body with squash anchored at the bottom, lean about the bottom
    // bodies are drawn symmetric (the sandwich's DAD flag must stay readable), so a creature turns by lean and gaze
    ctx.translate(st.x, bodyY); ctx.rotate(st.lean); ctx.scale(1 + st.squash * .6, 1 - st.squash);
    BODY[spec.type](ctx, s, st, T);
    drawFace(ctx, spec, st, T);
    ctx.restore();
    return st;
  };
  // world points: the body box and the mouth (for hands, mouths and captions)
  C.box = (spec, t) => { const T = C.TYPES[spec.type], st = C.eval(spec, t), h = spec.s * T.ratio, b = st.y - T.legH * spec.s * st.legs + st.bob; return [st.x - spec.s / 2, b - h, st.x + spec.s / 2, b]; };
  // ---------- the gold running stitch ----------
  C.stitch = (ctx, spec, t, t0, dur, o = {}) => {
    if (t < t0 || t > t0 + dur + (o.hold ?? .35)) return;
    const T = C.TYPES[spec.type], st = C.eval(spec, t), s = spec.s * (o.scale || 1.12), legH = T.legH * spec.s * st.legs;
    const pts = C.outline(spec.type, s).map(([x, y]) => [st.x + x, st.y - legH + st.bob + y + (s - spec.s) * T.ratio * .5]);
    const k = clamp((t - t0) / dur), fade = 1 - clamp((t - t0 - dur) / (o.hold ?? .35));
    const lens = [0]; for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = lens.at(-1), upto = L * smoothK(k), dash = spec.s * .09, lw = Math.max(2.2, spec.s * .045) * (o.width || 1);
    ctx.save(); ctx.globalAlpha *= fade; ctx.lineCap = 'round';
    // thread from the thief's fingertip (or mouth) to where the stitch begins
    if (o.from) { const a = clamp(k / .25); ctx.strokeStyle = GOLD; ctx.lineWidth = lw * .55; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(o.from[0], o.from[1]);
      ctx.quadraticCurveTo((o.from[0] + pts[0][0]) / 2, Math.min(o.from[1], pts[0][1]) - spec.s * .4, lerp(o.from[0], pts[0][0], a), lerp(o.from[1], pts[0][1], a)); ctx.stroke(); }
    const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length && lens[i - 1] < upto; i++) { const seg = lens[i] - lens[i - 1], q = clamp((upto - lens[i - 1]) / seg); ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], q), lerp(pts[i - 1][1], pts[i][1], q)); } };
    ctx.setLineDash([dash, dash * .8]);
    path(); ctx.strokeStyle = THREAD_DARK; ctx.lineWidth = lw * 1.8; ctx.stroke();
    path(); ctx.strokeStyle = GOLD; ctx.lineWidth = lw; ctx.stroke();
    // the needle at the head of the stitch, with a twinkle
    let hx = pts[0][0], hy = pts[0][1];
    for (let i = 1; i < pts.length; i++) if (lens[i] >= upto) { const q = clamp((upto - lens[i - 1]) / (lens[i] - lens[i - 1])); hx = lerp(pts[i - 1][0], pts[i][0], q); hy = lerp(pts[i - 1][1], pts[i][1], q); break; }
    if (k < 1) {
      ctx.setLineDash([]); ctx.strokeStyle = '#DDE3EE'; ctx.lineWidth = lw * .8; ctx.beginPath(); ctx.moveTo(hx - spec.s * .1, hy - spec.s * .1); ctx.lineTo(hx + spec.s * .05, hy + spec.s * .05); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = lw * .3; ctx.stroke();
    }
    const tw = (Math.sin(t * 30) * .5 + .5) * (k < 1 ? 1 : fade);
    ctx.fillStyle = `rgba(255,236,150,${.8 * tw})`; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? spec.s * .04 : spec.s * .12 * (.6 + tw * .4); ctx.lineTo(hx + Math.cos(a) * r, hy + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  // ---------- a swarm: n creatures seeded along a path, each with its own size, delay, speed and face ----------
  C.swarm = (o) => {
    const R = rng(o.seed || 7), out = [];
    for (let i = 0; i < o.n; i++) {
      const k = (i + R() * .8) / o.n, x0 = o.from ? o.from[0] + (R() - .5) * (o.spread || 60 * U) : lerp(o.x0, o.x1, k), y = (o.y ?? FLOOR) + (R() - .5) * (o.depth || 0);
      const to = lerp(o.x0, o.x1, k) + (R() - .5) * (o.jitter || 30 * U), t0 = o.t0 + R() * (o.stagger ?? .6), s = (o.s || 34 * U) * (.8 + R() * .45);
      const faces = ['happy', 'grin', 'shock', 'cheer'], f = faces[Math.floor(R() * faces.length)];
      out.push(C.make(o.type || 'popcorn', { id: `${o.type || 'popcorn'}${i}`, x: x0, y, s, seed: i + 3, flip: to < x0,
        do: [[0, 'wake', { dur: .35 }], [t0, 'hop', { to, h: s * (.7 + R() * .8), dur: (o.dur || .9) * (.8 + R() * .5) }]].concat(o.then ? o.then(i, to, R) : []), faces: [[0, f]] }));
    }
    return out;
  };
})();
