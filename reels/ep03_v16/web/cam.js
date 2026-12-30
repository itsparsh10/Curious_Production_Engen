// =====================================================================================
//  Camera engine. A camera is a plain object:
//    { x, y, z, r, tilt, focus, dof, focX, focY, key, keyY }
//    x, y   world point shown at the screen centre (world = px at z 1 on the subject plane)
//    z      zoom, r roll (radians), tilt -1 (high angle, looking down) .. +1 (low angle, looking up)
//    focus  depth that is sharp (1 = subject plane), dof blur px per unit of depth away from it
//    focX, focY  world point every zoom move (push, settle, punch, impact) scales about: the subject's
//           eye line, so a push-in never pushes the head out of the top of the frame (set by CAM.frame)
//    key    keystone pitch in degrees (+ low angle: bottom wider, the subject towers; - high angle: top
//           wider, head bigger than feet); keyY the screen row the keystone holds fixed. SCENE applies it
//           with CAM.warp after the world is drawn (UI and captions are not warped).
//  Parallax depth p: 0 fixed sky, .3 far hills, .7 back wall, 1 subject plane, 1.4+ foreground.
//
//  Numbers measured from the reference videos (analysis/tools/framing.py + study.py, bible/09 section 3):
//    head width / frame width: shorts p25/50/75 .12/.24/.36 (eye line .35-.44 of H),
//                              long .07/.09/.15 (eye line .39-.46)
//    shorts: median shot .81 s, push-in 3-13 %/s, punch-in 2.8 % on beats (22-50/min) easing back in
//            ~4 frames, settle-in on ~12 % of shots (entries only)
//    long:   median shot 1.6 s, push-in 1.9-4.8 %/s, punch 2.5 % (9-18/min), settles on 1-7 % of shots
// =====================================================================================
const CAMNORM = FORMAT === 'long'
  ? { push: .020, punch: .025, punchTau: .05, settle: .04, settleDur: .27, zMax: 1.12 }
  : { push: .039, punch: .028, punchTau: .05, settle: .06, settleDur: .27, zMax: 1.18 };
// zMax: the zoom (about the eye line) a shot may reach through push + punch + settle; framing keeps the
// headroom rule at that zoom, not only on the first frame.

// FRAMING[size] = { head: head width / frame width, eye: eye line / frame height, top: least headroom as a
//   fraction of H (null = the size may crop the head, negative = the hair top may be trimmed that much),
//   arms: keep the arms and hands of the framed subject inside the frame }. Measured, bible/09 section 3.
const FRAMING = FORMAT === 'long' ? {
  ECU: { head: .55, eye: .44, top: null }, CU: { head: .30, eye: .42, top: -.015 }, MCU: { head: .19, eye: .40, top: .03 },
  MS: { head: .12, eye: .40, top: .03, arms: true }, MWS: { head: .09, eye: .41, top: .03, arms: true },
  WS: { head: .065, eye: .43, top: .03, arms: true }, EWS: { head: .035, eye: .46, top: .03, arms: true },
} : {
  ECU: { head: 1.0, eye: .44, top: null }, CU: { head: .55, eye: .40, top: -.015 }, MCU: { head: .38, eye: .38, top: .03 },
  MS: { head: .24, eye: .38, top: .03, arms: true }, MWS: { head: .18, eye: .40, top: .03, arms: true },
  WS: { head: .12, eye: .43, top: .03, arms: true }, EWS: { head: .07, eye: .46, top: .03, arms: true },
};
// ANGLES[kind] = { deg: keystone pitch, tilt: parallax tilt (cam.tilt), eye: shift of the eye line (fraction of H,
//   + = subject lower), zoom: size factor }. high = looking down (top wider, subject lower-centre, more floor,
//   horizon up); low = looking up (bottom wider, subject towers, horizon down).
//   tilt beyond +-1 is deliberate: it moves the far layers (horizon, back wall, sky) by tilt * 12 % of H at depth 0, so the
//   horizon climbs above the subject's head (high) or drops below the shoulders (low); sets use the same parallax formula.
const ANGLES = FORMAT === 'long' ? {
  high: { deg: -14, tilt: -2.2, eye: .07, zoom: .9 }, low: { deg: 14, tilt: 2, eye: -.04, zoom: 1 },
} : {
  high: { deg: -15, tilt: -2.2, eye: .08, zoom: .9 }, low: { deg: 15, tilt: 2, eye: -.04, zoom: 1 },
};
const _CAM_F = 1.0;                   // keystone focal length in frame heights (vertical field of view ~53 deg)

const CAM = {
  base(o = {}) { return Object.assign({ x: CX, y: CY, z: 1, r: 0, tilt: 0, focus: 1, dof: 0 }, o); },

  // frame(subject, 'ECU'|'CU'|'MCU'|'MS'|'MWS'|'WS'|'EWS', {dx, dy, z, side, angle, angleK, r, dof, zMax}) -> camera
  //   subject: an anchor { x, y (feet), headX, headY, headW, height, halfW? } (ACT.anchor; SCENE adds halfW)
  //   side: -1 / +1 puts the subject on the left / right third; angle: 'high' | 'low' (see ANGLES)
  frame(sub, size = 'MS', o = {}) {
    const F = FRAMING[size] || FRAMING.MS;
    const sx = o.side ? o.side * W * (FORMAT === 'long' ? .2 : .14) : 0;
    const P = _cam_fit([sub], F, o, (F.head * W) / Math.max(1, sub.headW), sub.headX ?? sub.x, Math.abs(sx));
    const eyeY = sub.headY + (sub.headW || 0) * .05;
    return _cam_make(P, sub.headX ?? sub.x, eyeY, sx, o);
  },
  // frame2(a, b, {size 'MS', z, dx, dy, feet, angle, angleK}) two-shot / group: both heads at the size's head width
  //   (average), both bodies and arms inside 88 % of the width, the eye line of the size (two speakers default to this)
  frame2(a, b, o = {}) {
    const F = FRAMING[o.size] || FRAMING.MS;
    const hw = (a.headW + b.headW) / 2, ext = s => s.halfW ?? s.headW * 1.15;
    const l = Math.min(a.headX - ext(a), b.headX - ext(b)), r = Math.max(a.headX + ext(a), b.headX + ext(b));
    let z = Math.min((F.head * W) / Math.max(1, hw), (W * .88) / Math.max(1, r - l));
    if (o.feet) { const top = Math.min(a.y - a.height, b.y - b.height), bot = Math.max(a.y, b.y) + 30 * U; z = Math.min(z, H * .86 / Math.max(1, bot - top)); }
    const P = _cam_fit([a, b], Object.assign({}, F, { arms: false }), o, z, (l + r) / 2, 0);
    const eyeY = (a.headY + a.headW * .05 + b.headY + b.headW * .05) / 2;
    return _cam_make(P, (l + r) / 2, eyeY, 0, o);
  },
  // establishing wide of a whole set: world rect -> camera
  rect(x0, y0, x1, y1, o = {}) {
    const z = Math.min(W / (x1 - x0), H / (y1 - y0)) * (o.z || 1);
    return CAM.base({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, tilt: o.tilt || 0 });
  },

  // ---------- moves (lt = time since the shot started); all zooms scale about cam.focX/focY when set ----------
  // the signature slow push-in under almost every shot; max caps the total zoom (a rush: push .6, max 1.9)
  push(cam, lt, rate = CAMNORM.push, max = Infinity) { return _cam_z(cam, cam.z * Math.min(max, Math.exp(rate * lt))); },
  pull(cam, lt, rate = CAMNORM.push) { return _cam_z(cam, cam.z * Math.exp(-rate * lt)); },
  // shot opens zoomed in (or out) and settles to the framing
  settle(cam, lt, amt = CAMNORM.settle, dur = CAMNORM.settleDur) { return _cam_z(cam, cam.z * (1 + amt * (1 - easeOut(clamp(lt / dur))))); },
  // punch-ins on beats: instant +mag, eases back with time constant tau (measured: back in ~4 frames)
  punch(cam, lt, times, mag = CAMNORM.punch, tau = CAMNORM.punchTau) {
    let k = 0;
    for (const tp of times) { const d = lt - (Array.isArray(tp) ? tp[0] : tp); if (d >= 0 && d < tau * 8) k += (Array.isArray(tp) ? tp[1] : mag) * Math.exp(-d / tau); }
    return k ? _cam_z(cam, cam.z * (1 + k)) : cam;
  },
  // impact zoom: bigger punch that holds a little, for hits, reveals and screams
  impact(cam, lt, t0, mag = .12, hold = .08, tau = .12) {
    const d = lt - t0; if (d < 0) return cam;
    const k = d < hold ? mag * easeOut(clamp(d / .04)) : mag * Math.exp(-(d - hold) / tau);
    return _cam_z(cam, cam.z * (1 + k));
  },
  // dolly between two cameras (any keys: x, y, z, r, tilt, key)
  dolly(a, b, lt, t0, t1, fn = ease) { return mixv(a, b, fn(inv(t0, t1, lt))); },
  keys(lt, keys, fn = ease) { return kf(lt, keys, fn); },
  // track a moving subject with a soft spring lag: target(lt) -> camera
  track(lt, target, o = {}) {
    const f = o.f ?? 1.6, z = o.z ?? .9;
    const cx = spring(lt, s => target(s).x, { f, z }), cy = spring(lt, s => target(s).y, { f, z });
    const c = target(lt), dx = cx - c.x, dy = cy - c.y;
    return Object.assign({}, c, { x: cx, y: cy }, c.focX !== undefined ? { focX: c.focX + dx, focY: c.focY + dy } : {});
  },
  // roll / dutch angle that eases in (keep it for panic and chaos: 3-7 deg)
  roll(cam, lt, ang, t0 = 0, d = .3) { return Object.assign({}, cam, { r: (cam.r || 0) + ang * ease(inv(t0, t0 + d, lt)) }); },
  // angle(cam, 'high'|'low'|'eye', k = 1): high = looking down (top wider, horizon up), low = looking up (bottom
  //   wider, horizon down, the subject towers). CAM.frame/frame2 with {angle} also re-place the subject; on any other
  //   camera this adds the tilt and keystone and widens the shot to keep the same apparent size.
  angle(cam, kind, k = 1) {
    const A = ANGLES[kind];
    if (!A) return Object.assign({}, cam, { tilt: 0, key: 0, _ang: null });
    if (cam._ang === kind) return cam;
    const deg = A.deg * k;
    return _cam_z(Object.assign({}, cam, { tilt: A.tilt * k, key: deg, keyY: cam.keyY ?? CY, _ang: kind }), cam.z * lerp(1, A.zoom, k) / CAM.keyMag(deg, cam.keyY ?? CY));
  },
  // camera shake: alternating jolts that decay. amp in screen px, f in Hz
  shake(lt, t0, amp = 18 * U, dur = .35, f = 22) {
    const d = lt - t0; if (d < 0 || d > dur) return [0, 0, 0];
    const k = amp * Math.pow(1 - d / dur, 2);
    return [k * Math.sin(d * f * TAU + .3), k * .75 * Math.sin(d * f * 1.3 * TAU + 1.7), k * .0008 * Math.sin(d * f * .7 * TAU)];
  },
  // handheld float: tiny continuous drift, so held shots never freeze
  float(lt, amp = 4 * U, seed = 0) { return [fbm1(lt * .6, seed) * amp, fbm1(lt * .5, seed + 9) * amp * .7]; },

  // one call for the house style: framing -> settle -> push -> punches -> float
  //   CAM.style(cam, lt, { punches: [t...], settle: true|amt, push: rate|false, pushMax, impact, impactMag, float: true })
  style(cam, lt, o = {}) {
    let c = cam;
    if (o.settle) c = CAM.settle(c, lt, typeof o.settle === 'number' ? o.settle : CAMNORM.settle);
    if (o.push !== false) c = (o.push ?? CAMNORM.push) >= 0 ? CAM.push(c, lt, o.push ?? CAMNORM.push, o.pushMax ?? Infinity) : CAM.pull(c, lt, -(o.push));
    if (o.punches) c = CAM.punch(c, lt, o.punches);
    if (o.impact !== undefined) c = CAM.impact(c, lt, o.impact, o.impactMag || .12);
    if (o.float !== false) { const [fx, fy] = CAM.float(lt, 3 * U, o.seed || 0); c = Object.assign({}, c, { x: c.x + fx / c.z, y: c.y + fy / c.z }); }
    return c;
  },

  // ---------- keystone (the visible part of high / low angles) ----------
  // keyMag(deg, y) -> horizontal magnification the keystone gives screen row y (CAM.frame divides it out)
  keyMag(deg, y = CY) { if (!deg) return 1; const K = _cam_key(deg, y); return K.den(y - CY) * K.m / K.f; },
  // keystone(ctx, deg, ay = CY): redraws the frame on ctx as if the camera pitched by deg (+ up / - down): horizontal
  //   strips whose width scale follows the pitch (a true rotation homography of the flat frame), overscanned so no
  //   edge shows, holding screen row ay fixed. ~480 strip drawImage calls, no per-pixel JS.
  keystone(ctx, deg, ay = CY) {
    if (!deg || Math.abs(deg) < .05) return;
    const K = _cam_key(deg, ay), src = _cam_buf('key'), sc = src.getContext('2d');
    sc.setTransform(1, 0, 0, 1, 0, 0); sc.globalAlpha = 1; sc.globalCompositeOperation = 'copy'; sc.filter = 'none'; sc.drawImage(ctx.canvas, 0, 0);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, W, H);
    const step = Math.max(2, Math.round(H / 480));
    for (let y = 0; y < H; y += step) {
      const y1 = Math.min(H, y + step), s0 = K.ys(y), s1 = K.ys(y1), hw = W / 2 * K.sx((y + y1) / 2);
      ctx.drawImage(src, CX - hw, s0, hw * 2, Math.max(.01, s1 - s0), 0, y, W, y1 - y);
    }
    ctx.restore();
  },
  // warp(ctx, cam): apply the camera's keystone (cam.key, cam.keyY) to everything drawn so far
  warp(ctx, cam) { if (cam && cam.key) CAM.keystone(ctx, cam.key, cam.keyY ?? CY); },
  // warpPt(cam, x, y) -> [x, y] where a pre-warp screen point lands after CAM.warp (for UI that must follow the picture)
  warpPt(cam, x, y) {
    if (!cam || !cam.key) return [x, y];
    const K = _cam_key(cam.key, cam.keyY ?? CY), Y = (y - CY - K.A) * K.m - K.f * K.t;
    const w = K.f * (K.s * K.f + Y * K.c) / (K.f * K.c - Y * K.s);
    return [CX + (x - CX) / K.sx(CY + w), CY + w];
  },

  // ---------- depth of field ----------
  blurAt(cam, p) { return cam.dof ? Math.min(24 * U, Math.abs(p - (cam.focus ?? 1)) * cam.dof) : 0; },
  // horizon line on screen (for sets that draw a floor plane): moves with tilt
  horizon(cam, worldY) { return H / 2 + (worldY - cam.y) * cam.z + (cam.tilt || 0) * H * .12; },
};

// ---------- framing internals ----------
// new zoom, scaled about the camera's focus point (the eye line) when it has one
function _cam_z(cam, z) {
  if (cam.focX === undefined || !cam.z) return Object.assign({}, cam, { z });
  const k = cam.z / z;
  return Object.assign({}, cam, { z, x: cam.focX - (cam.focX - cam.x) * k, y: cam.focY - (cam.focY - cam.y) * k });
}
// fit subjects for framing F: zoom z0 -> { z, eyeS (screen row of the eye line), deg, tilt, kind }
//   headroom: the highest head top stays >= F.top * H below the frame top at the peak zoom (zMax, about the eye),
//   after the keystone; arms: the subject's half width (with its pose) stays inside the frame (MS and wider)
function _cam_fit(subs, F, o, z0, cx, sxAbs) {
  const kind = o.angle && ANGLES[o.angle] ? o.angle : null, A = kind ? ANGLES[kind] : null, k = o.angleK ?? 1;
  let z = z0 * (o.z || 1) * (A ? lerp(1, A.zoom, k) : 1);
  let eyeS = (F.eye + (A ? A.eye * k : 0)) * H;
  const deg = A ? A.deg * k : 0, tilt = A ? A.tilt * k : (o.tilt || 0), ky = 1 + tilt * .025;
  if (F.arms) for (const s of subs) if (s.halfW) z = Math.min(z, (W / 2 - sxAbs - W * .03) / (s.halfW * (o.zMax ?? CAMNORM.zMax)));
  const zBase = z;
  if (deg) z = zBase / CAM.keyMag(deg, eyeS);
  if (F.top !== null && F.top !== undefined && !o.noGuard) {
    const zm = o.zMax ?? CAMNORM.zMax;
    for (let i = 0; i < 3; i++) {
      let worst = 0;
      for (const s of subs) {
        const eyeY = s.headY + (s.headW || 0) * .05, top = s.y - s.height;
        const yT = eyeS - (eyeY - top) * z * zm * ky;
        const yTw = deg ? CAM.warpPt({ key: deg, keyY: eyeS }, CX, yT)[1] : yT;
        worst = Math.max(worst, F.top * H - yTw);
      }
      if (worst <= .5) break;
      eyeS += worst * (deg ? 1.15 : 1);                       // move the faces down until the head top clears
      if (deg) z = zBase / CAM.keyMag(deg, eyeS);
    }
  }
  return { z, eyeS, deg, tilt, ky, kind };
}
// camera from a fit: the eye line point (ex, ey) lands on screen row eyeS, offset sideways by sx px
function _cam_make(P, ex, ey, sx, o) {
  const z = P.z;
  const c = CAM.base({
    x: ex - sx / z + (o.dx || 0), y: ey - (P.eyeS - CY) / (z * P.ky) + (o.dy || 0),
    z, r: o.r || 0, tilt: P.tilt, focus: 1, dof: o.dof ?? 0, focX: ex + (o.dx || 0), focY: ey + (o.dy || 0),
  });
  if (P.deg) Object.assign(c, { key: P.deg, keyY: P.eyeS, _ang: P.kind });
  return c;
}
// keystone geometry: a camera pitch of deg degrees applied to the flat frame (rotation homography),
// dst row y samples src row ys(y), with horizontal src/dst scale sx(y); m overscans so no edge shows
function _cam_key(deg, ay) {
  const th = deg * Math.PI / 180, c = Math.cos(th), s = Math.sin(th), t = Math.tan(th), f = H * _CAM_F;
  const den = w => s * w + c * f;
  let m = f / (c * f - Math.abs(s) * H / 2);
  const T = w => (f * (c * w - s * f) / den(w) + f * t);
  const span = (T(H / 2) - T(-H / 2)) / m;
  if (span > H) m *= span / H;
  const lo = -CY - T(-H / 2) / m, hi = CY - T(H / 2) / m;
  const A = clamp(ay - CY - T(ay - CY) / m, lo, hi);
  return { c, s, t, f, m, A, den, ys: y => CY + A + T(y - CY) / m, sx: y => f / (den(y - CY) * m) };
}
const _cam_bufs = {};
function _cam_buf(name) {
  let c = _cam_bufs[name];
  if (!c) { c = document.createElement('canvas'); c.width = W; c.height = H; _cam_bufs[name] = c; }
  return c;
}

// apply a camera for a parallax depth p (call before drawing anything that lives in the world)
function applyCam(ctx, cam, p = 1) {
  const z = 1 + ((cam.z || 1) - 1) * p;
  const tilt = cam.tilt || 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(CX + (cam.sx || 0), CY + (cam.sy || 0));
  ctx.rotate((cam.r || 0) * Math.min(1, p));
  // angle: low angle pushes far layers down and stretches near ones up from the ground (and inverse)
  ctx.translate(0, tilt * H * .12 * (1 - Math.min(p, 1.4)));
  ctx.scale(z, z * (1 + tilt * .05 * (p - .5)));
  ctx.translate(-(CX + ((cam.x ?? CX) - CX) * p), -(CY + ((cam.y ?? CY) - CY) * p));
}
// world -> screen for a point on depth p, before the keystone (what SCENE's world / screen passes draw with)
function toScreen(cam, x, y, p = 1) {
  const z = 1 + ((cam.z || 1) - 1) * p, r = (cam.r || 0) * Math.min(1, p);
  const tilt = cam.tilt || 0;
  const dx = (x - (CX + ((cam.x ?? CX) - CX) * p)) * z, dy = (y - (CY + ((cam.y ?? CY) - CY) * p)) * z * (1 + tilt * .05 * (p - .5));
  return [CX + (cam.sx || 0) + dx * Math.cos(r) - dy * Math.sin(r), CY + (cam.sy || 0) + dx * Math.sin(r) + dy * Math.cos(r) + tilt * H * .12 * (1 - Math.min(p, 1.4))];
}
// world -> final screen point, after the keystone (for UI drawn over the finished shot: name tags, speech)
const toView = (cam, x, y, p = 1) => { const [sx, sy] = toScreen(cam, x, y, p); return CAM.warpPt(cam, sx, sy); };
// shake as a camera offset in screen px (comp.js applies it after the shot is drawn)
const withShake = (cam, s) => Object.assign({}, cam, { sx: (cam.sx || 0) + s[0], sy: (cam.sy || 0) + s[1], r: (cam.r || 0) + (s[2] || 0) });

// ---------- POV and over-the-shoulder overlays ----------
const POV = {
  // first person: head bob + optional hands holding a phone / controller / nothing
  bob(lt, walk = 0) { return [Math.sin(lt * 7.5) * 10 * U * walk + fbm1(lt * .8, 3) * 5 * U, Math.abs(Math.sin(lt * 7.5)) * 14 * U * walk + fbm1(lt * .7, 5) * 4 * U]; },
  // eye-lid vignette for waking / blinking POV: k 0 open .. 1 shut
  lids(ctx, k) {
    if (k <= 0) return;
    SCREEN(ctx); ctx.fillStyle = '#0B0710';
    const h = H * .52 * easeIn(k);
    ctx.beginPath(); ctx.ellipse(CX, -H * .25 + h, W * .9, H * .5, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(CX, H * 1.25 - h, W * .9, H * .5, 0, 0, TAU); ctx.fill();
  },
};
