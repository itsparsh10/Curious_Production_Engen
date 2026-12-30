// =====================================================================================
//  Patch Studio engine v2 · sets_v18b_v4: props and staging for Sneeze V4 (long form), driven by studio.json data
//  New file (LOCK.json: extend, never rewrite). Loads after sets_v18_long.js.
//
//  setO.props = [ { prop, x, y, w, opts, from, until, rot, front } ]   world props for v18world scenes. x = offset from
//     the frame centre, y = height above the floor (1080 units); x, y, w, rot and every opts value take [[t, v]] keyframes
//     on the shot clock; front: true draws it in front of the cast.
//  Props: giftBox { open, hat }, babyDragon { hatch, flame, duck, fade, look }, glassDome { lift }, planter { col, bloom },
//     pollen { glow }, redFlower, cashCoin, statusTile { name, text, warn }
//  SETS.v18topdown   the street seen straight down: a river of copies, the hat, Mina, two hands reaching
// =====================================================================================
(function () {
  if (typeof V18 === 'undefined') return;
  const KF = V18.KF, INK = (typeof CP !== 'undefined' && CP.INK) || '#2A1B2E';
  const hsh = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const fs = (c, fill, lw) => { c.fillStyle = fill; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); } };
  const clamp01 = v => Math.max(0, Math.min(1, v));

  // ---------------------------------------------------------------- props (each draws with its base at 0,0)
  const P = {};
  // a pink gift box; open 0..1 lifts the lid away and the strawberry hat rises out
  P.giftBox = (o = {}) => (c, w) => {
    const op = clamp01(o.open ?? 0), lw = Math.max(2, w * .04), h = w * .62;
    if (o.hat !== false && op > .05) { c.save(); c.translate(0, -h - op * w * .22); V18.strawberryHat(c, 0, 0, w * .78, o.t || 0); c.restore(); }
    rr(c, -w / 2, -h, w, h, w * .06); fs(c, '#FF7EB6', lw);
    c.fillStyle = '#FFE27A'; c.fillRect(-w * .07, -h, w * .14, h); c.strokeStyle = INK; c.lineWidth = lw * .6; c.strokeRect(-w * .07, -h, w * .14, h);
    c.save(); c.translate(-w * .55 * op, -h - op * w * .35); c.rotate(-op * .9);
    rr(c, -w * .56, -w * .16, w * 1.12, w * .18, w * .05); fs(c, '#FF5AA0', lw);
    c.fillStyle = '#FFE27A'; c.fillRect(-w * .08, -w * .16, w * .16, w * .18);
    for (const sd of [-1, 1]) { c.beginPath(); c.ellipse(sd * w * .14, -w * .24, w * .13, w * .08, sd * .5, 0, Math.PI * 2); fs(c, '#FFE27A', lw * .8); }
    c.restore();
  };
  // the baby dragon: a blocky purple hatchling. hatch 0..1 (egg -> dragon), flame 0..1 (a tiny sneeze of fire),
  //   duck 0..1 (it ducks), fade 0..1 (golden dissolve), look -1..1, flap (wing speed)
  P.babyDragon = (o = {}) => (c, w) => {
    const t = o.t || 0, hatch = clamp01(o.hatch ?? 1), fade = clamp01(o.fade ?? 0), duck = clamp01(o.duck ?? 0), lw = Math.max(2, w * .035);
    c.save(); c.globalAlpha *= 1 - fade;
    if (hatch < 1) {
      const sh = hatch > .5 ? (hatch - .5) * 2 : 0, wob = Math.sin(t * 30) * .08 * (hatch < .5 ? hatch * 2 : 1);
      c.save(); c.rotate(wob);
      for (const sd of [-1, 1]) { c.save(); c.translate(sd * sh * w * .35, -sh * w * .2); c.rotate(sd * sh * .8);
        c.beginPath(); c.ellipse(0, -w * .35, w * .3, w * .38, 0, sd < 0 ? Math.PI * .5 : -Math.PI * .5, sd < 0 ? Math.PI * 1.5 : Math.PI * .5); c.closePath(); fs(c, '#F3E9FF', lw);
        c.fillStyle = '#B98BFF'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(sd * w * .12, -w * (.2 + i * .14), w * .03, 0, Math.PI * 2); c.fill(); }
        c.restore(); }
      c.restore();
      if (sh <= 0) { c.restore(); return; }
      c.globalAlpha *= sh;
    }
    const by = duck * w * .18, flap = Math.sin(t * (o.flap ?? 9)) * .35;
    c.translate(0, by);
    for (const sd of [-1, 1]) { c.save(); c.translate(sd * w * .22, -w * .62); c.rotate(sd * (.5 + flap));
      c.beginPath(); c.moveTo(0, 0); c.lineTo(sd * w * .42, -w * .18); c.lineTo(sd * w * .34, w * .08); c.lineTo(sd * w * .16, w * .02); c.closePath(); fs(c, '#C58BFF', lw); c.restore(); }
    c.beginPath(); c.moveTo(w * .28, -w * .2); c.quadraticCurveTo(w * .62, -w * .18, w * .55, -w * .45); c.lineWidth = w * .09; c.strokeStyle = INK; c.stroke(); c.lineWidth = w * .06; c.strokeStyle = '#8B5CF6'; c.stroke();
    rr(c, -w * .3, -w * .66, w * .6, w * .58, w * .12); fs(c, '#8B5CF6', lw);
    rr(c, -w * .18, -w * .5, w * .36, w * .36, w * .1); fs(c, '#D8C4FF', lw * .6);
    for (const sd of [-1, 1]) { rr(c, sd * w * .2 - w * .08, -w * .12, w * .16, w * .14, w * .04); fs(c, '#7A47E6', lw); }
    const hy = -w * (.98 - duck * .12);
    rr(c, -w * .34, hy, w * .68, w * .44, w * .14); fs(c, '#9C6BFF', lw);
    for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(sd * w * .18, hy + w * .02); c.lineTo(sd * w * .26, hy - w * .16); c.lineTo(sd * w * .06, hy + w * .04); c.closePath(); fs(c, '#FFE27A', lw * .8); }
    const lk = (o.look ?? 0) * w * .03;
    for (const sd of [-1, 1]) { c.beginPath(); c.ellipse(sd * w * .13, hy + w * .2, w * .1, w * .12, 0, 0, Math.PI * 2); fs(c, '#FFFFFF', lw * .8); c.beginPath(); c.arc(sd * w * .13 + lk, hy + w * .22, w * .055, 0, Math.PI * 2); c.fillStyle = INK; c.fill(); c.beginPath(); c.arc(sd * w * .13 + lk + w * .02, hy + w * .19, w * .018, 0, Math.PI * 2); c.fillStyle = '#FFF'; c.fill(); }
    c.beginPath(); c.ellipse(0, hy + w * .35, w * .12, w * .05, 0, 0, Math.PI); c.lineWidth = lw; c.strokeStyle = INK; c.stroke();
    const fl = clamp01(o.flame ?? 0);
    if (fl > 0) { c.save(); c.translate(w * .32, hy + w * .32); c.scale(fl, fl); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(w * .25, -w * .14, w * .42, 0); c.quadraticCurveTo(w * .25, w * .14, 0, 0); fs(c, '#FFB23F', lw * .7); c.beginPath(); c.moveTo(w * .04, 0); c.quadraticCurveTo(w * .18, -w * .06, w * .28, 0); c.quadraticCurveTo(w * .18, w * .06, w * .04, 0); c.fillStyle = '#FFF1A8'; c.fill(); c.restore(); }
    if (fade > 0) { c.globalAlpha = fade; c.fillStyle = '#FFE27A'; for (let i = 0; i < 18; i++) { c.beginPath(); c.arc((hsh(i, 1) - .5) * w * 1.2, -w * (.2 + hsh(i, 2) * .9) - fade * w * .6 * hsh(i, 3), w * .03, 0, Math.PI * 2); c.fill(); } }
    c.restore();
  };
  // a clear glass dome; lift 0..1 raises it (the stalk pushes it up)
  P.glassDome = (o = {}) => (c, w) => {
    const h = w * .95, lw = Math.max(2, w * .025), ly = -(o.lift ?? 0) * w * 1.4;
    c.save(); c.translate(0, ly);
    c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w / 2, -h * .55); c.quadraticCurveTo(-w / 2, -h, 0, -h); c.quadraticCurveTo(w / 2, -h, w / 2, -h * .55); c.lineTo(w / 2, 0); c.closePath();
    c.fillStyle = 'rgba(200,235,255,.28)'; c.fill(); c.lineWidth = lw; c.strokeStyle = 'rgba(42,27,46,.85)'; c.stroke();
    c.beginPath(); c.moveTo(-w * .32, -h * .2); c.lineTo(-w * .32, -h * .58); c.quadraticCurveTo(-w * .3, -h * .82, -w * .12, -h * .88); c.lineWidth = w * .05; c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineCap = 'round'; c.stroke();
    rr(c, -w * .56, -w * .04, w * 1.12, w * .08, w * .03); fs(c, '#9AD8F0', lw);
    c.restore();
  };
  // a planter: a blocky pot with one giant flower (bloom 0..1 opens it)
  P.planter = (o = {}) => (c, w) => {
    const lw = Math.max(2, w * .03), b = o.bloom ?? 1;
    if (b > 0) { c.save(); c.translate(0, -w * .34); c.scale(1, b); V18.flower(c, 0, 0, w * .62, o.kind || 'daisy', o.col || '#FF6FA8', o.t || 0, 3); c.restore(); }
    c.beginPath(); c.moveTo(-w * .32, -w * .38); c.lineTo(w * .32, -w * .38); c.lineTo(w * .25, 0); c.lineTo(-w * .25, 0); c.closePath(); fs(c, '#E8955A', lw);
    rr(c, -w * .36, -w * .44, w * .72, w * .1, w * .03); fs(c, '#F2A96E', lw);
  };
  P.redFlower = (o = {}) => (c, w) => { V18.flower(c, 0, 0, w * .5, o.kind || 'tulip', o.col || '#FF3D4F', o.t || 0, 7); };
  // a pollen speck, glowing
  P.pollen = (o = {}) => (c, w) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, w * 1.6); g.addColorStop(0, 'rgba(255,236,120,.9)'); g.addColorStop(1, 'rgba(255,236,120,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, w * 1.6, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(0, 0, w * .5, 0, Math.PI * 2); fs(c, '#FFD23F', Math.max(1.5, w * .12));
  };
  P.cashCoin = (o = {}) => (c, w) => {
    c.beginPath(); c.ellipse(0, -w / 2, w / 2, w / 2, 0, 0, Math.PI * 2); fs(c, '#FFC93C', Math.max(2, w * .07));
    c.beginPath(); c.ellipse(0, -w / 2, w * .32, w * .32, 0, 0, Math.PI * 2); c.lineWidth = w * .06; c.strokeStyle = '#E89B1C'; c.stroke();
    c.save(); c.font = `400 ${Math.round(w * .5)}px "Lilita One", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#B86E00'; c.fillText('$', 0, -w * .48); c.restore();
  };
  V18.registerV4Props = function () {
    if (typeof PROP === 'undefined' || PROP.babyDragon) return;
    for (const k in P) PROP[k] = P[k];
  };

  // ---------------------------------------------------------------- world props in v18world scenes
  const drawProps = (ctx, cam, t, list, front) => {
    for (const p of list || []) {
      if (!!p.front !== front || typeof PROP === 'undefined' || !PROP[p.prop]) continue;
      const lt = V18.lt;
      if (p.from !== undefined && lt < p.from) continue;
      if (p.until !== undefined && lt >= p.until) continue;
      const opts = { t }; for (const k in p.opts || {}) opts[k] = KF(p.opts[k]);
      const x = CX + (KF(p.x ?? 0) || 0) * U, y = FLOOR - (KF(p.y ?? 0) || 0) * U, w = (KF(p.w ?? 100) || 100) * U, rot = KF(p.rot ?? 0) || 0;
      ctx.save(); applyCam(ctx, cam, p.p ?? 1); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (p.flip) ctx.scale(-1, 1);
      if (p.alpha !== undefined) ctx.globalAlpha *= KF(p.alpha);
      PROP[p.prop](opts)(ctx, w); ctx.restore();
    }
  };
  const world0 = SETS.v18world;
  SETS.v18world = function (ctx, cam, t, o = {}) {
    V18.registerV4Props();
    // V4 rule: backgrounds about 20 % calmer than the cast (o.calm 0..1, default .2 for v18world): drawn into a layer
    //   and desaturated, so characters keep full colour; o.bgBlur softens the set (rack focus, depth)
    const calm = o.calm ?? .2, blur = KF(o.bgBlur ?? 0) || 0;
    let S;
    if ((calm > .01 || blur > .3) && typeof layer === 'function') {
      layer(ctx, { blur: blur > .3 ? blur : 0, post: lc => { if (calm > .01) { lc.save(); lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalCompositeOperation = 'saturation'; lc.globalAlpha = calm; lc.fillStyle = '#808080'; lc.fillRect(0, 0, W, H); lc.restore(); } } },
        lc => { S = world0(lc, cam, t, Object.assign({}, o, { props: undefined, clones: undefined })); drawProps(lc, cam, t, o.props, false); });
      if (o.clones) for (const c of [].concat(o.clones)) V18.clones(ctx, cam, t, c);   // characters keep full colour
    } else { S = world0(ctx, cam, t, o); drawProps(ctx, cam, t, o.props, false); }
    S = S || {};
    if ((o.props || []).some(p => p.front)) { const fg0 = S.fg; S.fg = c => { if (fg0) fg0(c); drawProps(c || ctx, cam, t, o.props, true); }; }
    return S;
  };

  // ---------------------------------------------------------------- the street from straight above
  // o: { n (copies), flow (px/s), seed, real: { x, y } (0..1, keyframes), mina: { x, y }, gap ([[t, v]] distance between
  //   the two reaching hands, 1080 px), lag (0..1 jitter), flowers (0..1) }
  const head = (c, x, y, s, kind, t) => {
    // shoulders, then the head from above
    c.beginPath(); c.ellipse(x, y + s * .15, s * .95, s * .5, 0, 0, Math.PI * 2);
    fs(c, kind === 'mina' ? '#FFC93C' : '#2F6BFF', Math.max(1.5, s * .07));
    c.beginPath(); c.arc(x, y, s * .52, 0, Math.PI * 2); fs(c, kind === 'mina' ? '#7A4A2A' : '#A8572A', Math.max(1.5, s * .07));
    c.beginPath(); c.arc(x - s * .12, y - s * .14, s * .2, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.18)'; c.fill();
    if (kind === 'mina') for (const sd of [-1, 1]) { c.beginPath(); c.arc(x + sd * s * .56, y - s * .05, s * .22, 0, Math.PI * 2); fs(c, '#7A4A2A', Math.max(1.5, s * .06)); c.beginPath(); c.arc(x + sd * s * .56, y - s * .3, s * .1, 0, Math.PI * 2); fs(c, '#FF4F6E', s * .04); }
    if (kind === 'real') {
      c.beginPath(); c.arc(x, y, s * .58, 0, Math.PI * 2); fs(c, '#E8243F', Math.max(1.5, s * .08));
      c.fillStyle = '#FFE27A'; for (let i = 0; i < 10; i++) { const a = i * 2.4, r = s * (.18 + (i % 3) * .12); c.beginPath(); c.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, s * .035, s * .05, a, 0, Math.PI * 2); c.fill(); }
      for (let i = 0; i < 5; i++) { const a = i * 1.257 + Math.sin(t * 3) * .05; c.beginPath(); c.ellipse(x + Math.cos(a) * s * .16, y + Math.sin(a) * s * .16, s * .16, s * .07, a, 0, Math.PI * 2); fs(c, '#52D46B', s * .03); }
    }
  };
  SETS.v18topdown = function (ctx, cam, t, o = {}) {
    const lt = V18.lt, n = o.n ?? 220, flow = o.flow ?? 120, seed = o.seed ?? 4, s0 = (o.size ?? 46) * U;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#D9C3A0'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(120,92,60,.25)'; ctx.lineWidth = 2 * U;
    for (let x = ((-t * flow * .0) % (120 * U)); x < W; x += 120 * U) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 120 * U) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    if (o.flowers !== 0) for (let i = 0; i < 40; i++) { const x = hsh(i, 21) * W, y = hsh(i, 22) < .5 ? hsh(i, 23) * H * .12 : H - hsh(i, 23) * H * .12; ctx.beginPath(); ctx.arc(x, y, 9 * U, 0, Math.PI * 2); ctx.fillStyle = ['#FF6FA8', '#FFD23F', '#FFFFFF', '#B98BFF'][i % 4]; ctx.fill(); }
    const jit = KF(o.lag ?? 0) || 0, stepT = jit > 0 ? Math.floor(t * 8) / 8 : t;
    const L = [];
    for (let i = 0; i < n; i++) {
      const id = seed * 1000 + i, yb = .12 + hsh(id, 1) * .76, sp = flow * (.8 + hsh(id, 2) * .4);
      let x = ((hsh(id, 3) * (W + 300 * U) + stepT * sp * U) % (W + 300 * U)) - 150 * U;
      const y = yb * H + Math.sin(stepT * 2 + i) * 6 * U;
      if (jit > 0 && hsh(id, Math.floor(t * 8)) < jit * .3) x += (hsh(id, 9) - .5) * 60 * U;
      L.push([x, y, s0 * (.85 + hsh(id, 4) * .3)]);
    }
    L.sort((a, b) => a[1] - b[1]);
    const R = o.real ? { x: KF(o.real.x) * W, y: KF(o.real.y) * H } : null, M = o.mina ? { x: KF(o.mina.x) * W, y: KF(o.mina.y) * H } : null;
    const clear = (x, y) => (R && Math.hypot(x - R.x, y - R.y) < s0 * 1.6) || (M && Math.hypot(x - M.x, y - M.y) < s0 * 1.6);
    for (const [x, y, s] of L) if (!clear(x, y)) head(ctx, x, y, s, 'copy', t);
    // the two reaching arms: from each shoulder toward the other, ending gap apart
    if (R && M) {
      const gap = (KF(o.gap ?? 40) || 0) * U, dx = M.x - R.x, dy = M.y - R.y, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d, reach = Math.max(0, (d - gap) / 2);
      for (const [P0, sgn, col] of [[R, 1, '#2F6BFF'], [M, -1, '#FFC93C']]) {
        const ex = P0.x + ux * sgn * reach, ey = P0.y + uy * sgn * reach;
        ctx.lineCap = 'round'; ctx.lineWidth = s0 * .5; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(P0.x, P0.y); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.lineWidth = s0 * .36; ctx.strokeStyle = col; ctx.stroke();
        ctx.beginPath(); ctx.arc(ex, ey, s0 * .24, 0, Math.PI * 2); fs(ctx, '#F2C9A4', 2.5 * U);
      }
    }
    if (R) head(ctx, R.x, R.y, s0 * 1.08, 'real', t);
    if (M) head(ctx, M.x, M.y, s0 * .95, 'mina', t);
    ctx.restore();
    return { floor: FLOOR, spots: { c: [CX, FLOOR] }, fg: () => { } };
  };
})();
