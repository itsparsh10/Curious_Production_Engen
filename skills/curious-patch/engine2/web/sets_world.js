// =====================================================================================
//  Patch Studio engine v2 · sets_world: game-world sets, procedural crowds, world kit
//
//  The game world is a light pseudo-3D world drawn with canvas 2D, built to sit on top of
//  cam.js parallax. A world point is (X, Y up, Z depth). q = ZF / Z is its perspective scale
//  (q = 1 on the subject plane, where characters stand at y = FLOOR), its parallax depth is
//  p = min(q, pmax) and it lands on screen exactly like toScreen(cam, x, y, p) would put the
//  layer point x = CX + (X - CX) q, y = Y0 + (FLOOR - Y0 - Y) q. So a character drawn with
//  applyCam(ctx, cam, 1) at (X, FLOOR - Y) stands on world (X, Y, ZF), and every block, wall,
//  and ground line shows true one-point perspective that stays right under pans and zooms.
//
//  Sets:   SETS.patchPark / obby / lava / tycoon / hatchArena / voidServer / skyIsland
//          (ctx, cam, t, o) -> { floor, spots, fg(ctx), horizon, ground(X, Z) }
//  Crowds: CROWD.avatar(ctx, x, y, s, seed, o), CROWD.draw(ctx, cam, t, o)
//  Kit:    WORLDKIT.building / blockTree / cloud / studs / block / island / truss / pad / sky ...
// =====================================================================================
var SETS = window.SETS = window.SETS || {};
var CROWD = window.CROWD = window.CROWD || {};
var WORLDKIT = window.WORLDKIT = window.WORLDKIT || {};

(function () {
  const _w_LONG = FORMAT === 'long';
  const _w_Y0 = _w_LONG ? H * .40 : H * .44;          // true horizon (vanishing line), world y
  const _w_ZF = 1000 * U;                               // depth of the subject plane (q = 1)
  const _w_GF = FLOOR - _w_Y0;
  const _w_PD = 1500 * U;                               // focal depth of the 2D (WORLDKIT) projector
  const _w_LW = 4.6 * U;                                // set outline width at q = 1

  // ---------- time of day ----------
  const _w_TOD = {
    morning: { name: 'morning', top: '#286DC7', mid: '#65ACE6', bot: '#FFD3A0', sun: '#FFF0B8', glow: '#FFC870', sunAt: [-.3, .55], cloud: '#FFFFFF', cloudSh: '#F5BFD3', tint: '#FFC890', tk: .06, haze: '#FFC89A', hk: .12, lights: 0, stars: 0 },
    afternoon: { name: 'afternoon', top: '#194FB2', mid: '#2D76CF', bot: '#5FA8E3', sun: '#FFF3B0', glow: '#FFF0A0', sunAt: [.3, .78], cloud: '#FFFFFF', cloudSh: '#8AB5E6', tint: null, tk: 0, haze: '#9ACFFF', hk: .1, lights: 0, stars: 0 },
    evening: { name: 'evening', top: '#432C9A', mid: '#DE5A98', bot: '#FF9845', sun: '#FFB25A', glow: '#FF9A4A', sunAt: [.24, .16], cloud: '#FFC9B0', cloudSh: '#C8649A', tint: '#FF7A58', tk: .14, haze: '#F0868A', hk: .26, lights: .7, stars: .2 },
    night: { name: 'night', top: '#120F52', mid: '#1F2A84', bot: '#3A3CB0', sun: '#FFF4D6', glow: '#8E98FF', sunAt: [-.28, .68], moon: true, cloud: '#3A44A0', cloudSh: '#232A78', tint: '#2630A0', tk: .3, haze: '#2C3496', hk: .3, lights: 1, stars: 1 },
  };
  const _w_cc = {};
  // set colour under the time-of-day tint (cached per colour, no t dependence)
  function _w_tc(T, col) {
    if (!T.tint || !col || col[0] !== '#') return col;
    const k = T.name + col; let v = _w_cc[k];
    if (!v) { v = mixc(col, T.tint, T.tk); _w_cc[k] = v; }
    return v;
  }
  const _w_h = (a, b = 0) => hash1(a * 12.9898 + b * 78.233);
  // vertical gradient drawn as thin solid bands (a gradient fill costs ~25x a solid fill on a CPU canvas).
  //   stops [[pos 0..1, '#hex'], ...] from y0 to y1; only the on-screen part is drawn
  function _w_vbands(ctx, x0, x1, y0, y1, stops, step = 5 * U) {
    const S = stops.map(q => [q[0], hex2rgb(q[1])]), n = Math.max(1, Math.ceil(Math.abs(y1 - y0) / step)), dy = (y1 - y0) / n;
    const i0 = Math.max(0, Math.floor((Math.min(0, H) - y0) / dy) - 1), i1 = Math.min(n, Math.ceil((H - y0) / dy) + 1);
    let prev = '';
    for (let i = Math.max(0, i0); i < i1; i++) {
      const u = (i + .5) / n; let k = 0; while (k < S.length - 2 && u > S[k + 1][0]) k++;
      const a = S[k], b = S[k + 1], e = clamp((u - a[0]) / Math.max(1e-6, b[0] - a[0]));
      const c = `rgb(${a[1][0] + (b[1][0] - a[1][0]) * e | 0},${a[1][1] + (b[1][1] - a[1][1]) * e | 0},${a[1][2] + (b[1][2] - a[1][2]) * e | 0})`;
      if (c !== prev) { ctx.fillStyle = c; prev = c; }
      ctx.fillRect(x0, y0 + i * dy, x1 - x0, dy + 1);
    }
  }
  const _w_GLITCH = ['#FF2BD6', '#19F0FF', '#A8FF2E', '#FFE600', '#7A2BFF', '#111018'];

  // ---------- Patchwork world palette + craft helpers (stitches, buttons, the Patch star) ----------
  const _w_CANDY = ['#ED85AF', '#59B5EB', '#F0DA6C', '#8ADB58', '#A481F0'];
  const _w_CANDY2 = ['#ED85AF', '#59B5EB', '#F0DA6C', '#8ADB58', '#A481F0', '#5CDBCC', '#F09D73'];
  const _w_MINT = '#67C750', _w_LILAC = '#7A5AD1', _w_GOLD = '#F7C948', _w_CREAM = '#FFF6E0', _w_WOOD = '#F2B566', _w_SILVER = '#A9A0E0';
  const _w_LEAF = ['#4FC46E', '#6FD05A', '#36B88E', '#ED85AF', '#4CC8A0', '#7A5AD1'];
  const _w_thc = {};
  // thread colour for a fabric: darker thread on light fabric, pale thread on dark fabric (cached per colour)
  function _w_thread(col) {
    let v = _w_thc[col]; if (v) return v;
    if (!col || col[0] !== '#') return 'rgba(255,255,255,.7)';
    const [r, g, b] = hex2rgb(col), l = (r * .3 + g * .59 + b * .11) / 255;
    v = l > .6 ? mixc(col, INK, .3) : mixc(col, '#FFFFFF', .62); _w_thc[col] = v; return v;
  }
  // stroke the current path as a stitch seam (dash d px, round caps)
  function _w_dash(ctx, lw, col, d) {
    ctx.setLineDash([d, d * .8]); ctx.lineCap = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.stroke(); ctx.setLineDash([]);
  }
  // the gold stitched Patch star at (x, y), outer radius r. o: { back (round fabric patch colour), col }
  function _w_pstar(ctx, x, y, r, lw, o = {}) {
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (o.back) { circle(ctx, x, y, r * 1.38); ctx.fillStyle = o.back; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); if (r > 5) { circle(ctx, x, y, r * 1.16); _w_dash(ctx, Math.max(.8, lw * .45), _w_thread(o.back), Math.max(2, r * .17)); } }
    const st = k => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = (i % 2 ? r * .5 : r) * k; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); };
    st(1); ctx.fillStyle = o.col || _w_GOLD; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
    if (r > 7) { st(.64); _w_dash(ctx, Math.max(.8, lw * .42), '#A36908', Math.max(2, r * .13)); }
    if (r > 9) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ellipse(ctx, x - r * .18, y - r * .3, r * .15, r * .08, -.6); ctx.fill(); }
    ctx.restore();
  }
  // 2D sewing button (front-facing disc with a rim and 4 holes) centred at (x, y)
  function _w_button2(ctx, x, y, r, col, lw) {
    circle(ctx, x, y, r); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
    circle(ctx, x, y, r * .74); ctx.lineWidth = Math.max(.8, lw * .6); ctx.strokeStyle = darken(col, .18); ctx.stroke();
    ctx.fillStyle = darken(col, .45); ctx.beginPath();
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(x + a * r * .25 + r * .11, y + b * r * .25); ctx.arc(x + a * r * .25, y + b * r * .25, r * .11, 0, TAU); }
    ctx.fill();
  }

  // ---------- projection ----------
  function _w_view(cam, pm = 1) { return { z: cam.z || 1, cx: cam.x ?? CX, cy: cam.y ?? CY, r: cam.r || 0, tl: cam.tilt || 0, ox: cam.sx || 0, oy: cam.sy || 0, pm }; }
  // world (X, Y up, Z depth) -> [screen x, screen y, px per world unit]
  function _w_P(V, X, Y, Z, pm) {
    const q = _w_ZF / Math.max(Z, 90 * U), p = Math.min(q, pm ?? V.pm);
    const zp = 1 + (V.z - 1) * p, ky = 1 + V.tl * .05 * (p - .5);
    const dx = ((X - CX) * q - (V.cx - CX) * p) * zp;
    const dy = (_w_Y0 + (_w_GF - Y) * q - CY - (V.cy - CY) * p) * zp * ky;
    const oy = V.tl * H * .12 * (1 - Math.min(p, 1.4)), rr = V.r * Math.min(1, p);
    if (rr) { const c = Math.cos(rr), s = Math.sin(rr); return [CX + V.ox + dx * c - dy * s, CY + V.oy + dx * s + dy * c + oy, q * zp]; }
    return [CX + V.ox + dx, CY + V.oy + dy + oy, q * zp];
  }
  // visible world X range at depth Z (with margin)
  function _w_xr(V, Z, m = .25) {
    const q = _w_ZF / Z, p = Math.min(q, V.pm), zp = 1 + (V.z - 1) * p;
    const half = W * (.5 + m) / zp + Math.abs(V.r) * H / zp;
    const c = CX + ((V.cx - CX) * p - V.ox / zp) / q;
    return [c - half / q, c + half / q];
  }
  // world X that lands near the left (side -1) or right (+1) frame edge at depth q under the current zoom (foreground framing pieces)
  function _w_edgeX(V, q, side, inset = 0) { const zp = 1 + (V.z - 1) * Math.min(q, 1.8); return CX + side * (W * .5 - inset) / (q * zp); }   // pans still move it (parallax), zoom keeps it at the edge
  // 2D one-point projector for WORLDKIT calls: X absolute, Y up from base line by, Z depth behind the front plane
  const _w_pr2 = (vx, vy, by) => (X, Y, Z) => { const s = _w_PD / (_w_PD + Z); return [vx + (X - vx) * s, vy + (by - Y - vy) * s, s]; };

  // ---------- boxes ----------
  const _w_FACES = [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]; // front back left right top bottom
  function _w_corners(pr, x0, y0, z0, w, h, d, rot) {
    const c = new Array(8);
    let ca = 1, sa = 0, cb = 1, sb = 0, cc = 1, sc = 0;
    if (rot) { ca = Math.cos(rot[0] || 0); sa = Math.sin(rot[0] || 0); cb = Math.cos(rot[1] || 0); sb = Math.sin(rot[1] || 0); cc = Math.cos(rot[2] || 0); sc = Math.sin(rot[2] || 0); }
    for (let i = 0; i < 8; i++) {
      let X = (i === 1 || i === 2 || i === 5 || i === 6) ? w : 0, Y = (i === 2 || i === 3 || i === 6 || i === 7) ? h : 0, Z = i >= 4 ? d : 0;
      if (rot) {
        let x = X - w / 2, y = Y - h / 2, z = Z - d / 2, t;
        t = x * ca + z * sa; z = -x * sa + z * ca; x = t;          // yaw
        t = y * cb - z * sb; z = y * sb + z * cb; y = t;           // pitch
        t = x * cc - y * sc; y = x * sc + y * cc; x = t;           // roll
        X = x + w / 2; Y = y + h / 2; Z = z + d / 2;
      }
      c[i] = pr(x0 + X, y0 + Y, z0 + Z);
    }
    return c;
  }
  function _w_area(c, f) { let a = 0; for (let i = 0; i < 4; i++) { const p = c[f[i]], n = c[f[(i + 1) & 3]]; a += p[0] * n[1] - n[0] * p[1]; } return a; }
  function _w_quad(ctx, c, f) { ctx.beginPath(); ctx.moveTo(c[f[0]][0], c[f[0]][1]); ctx.lineTo(c[f[1]][0], c[f[1]][1]); ctx.lineTo(c[f[2]][0], c[f[2]][1]); ctx.lineTo(c[f[3]][0], c[f[3]][1]); ctx.closePath(); }
  // affine transform so local (0,0)->a, (w,0)->b, (0,h)->c; returns local px per screen px scale
  function _w_xf(ctx, a, b, c, w, h) {
    ctx.transform((b[0] - a[0]) / w, (b[1] - a[1]) / w, (c[0] - a[0]) / h, (c[1] - a[1]) / h, a[0], a[1]);
    return Math.max(.05, Math.hypot(b[0] - a[0], b[1] - a[1]) / w);
  }
  // draw one block. o: { lw, ink, top, left, right, front (fn(ctx, w, h, lw)), sideFn (fn(ctx, d, h, lw, side)), topFn (fn(ctx, w, d, lw)),
  //   studs (n across the top), studCol, gloss, rot [yaw, pitch, roll], alpha, wire, flat, faceCols [6] }
  function _w_block(ctx, pr, x0, y0, z0, w, h, d, col, o = {}) {
    const c = _w_corners(pr, x0, y0, z0, w, h, d, o.rot);
    const k = c[0][2], lw = (o.lw ?? _w_LW) * Math.pow(Math.max(.05, k), .45);
    if (o.alpha !== undefined && o.alpha < 1) { ctx.save(); ctx.globalAlpha *= o.alpha; }
    const ink = o.ink || INK;
    const fc = o.faceCols || [col, darken(col, .14), o.left || darken(col, .09), o.right || darken(col, .2), o.top || lighten(col, .2), darken(col, .32)];
    let vis = 0;
    for (let f = 0; f < 6; f++) {
      const F = _w_FACES[f];
      if (_w_area(c, F) >= 0) continue;
      vis |= 1 << f;
      _w_quad(ctx, c, F);
      if (!o.wire) {
        const hp = c[0][1] - c[3][1];
        if (f === 0 && !o.flat && hp > 18 && Math.abs(c[0][1] - c[1][1]) < .5 && Math.abs(c[0][0] - c[3][0]) < .5) {
          _w_vbands(ctx, c[3][0], c[2][0], c[3][1], c[0][1], [[0, lighten(fc[0], .07)], [1, darken(fc[0], .07)]], Math.max(4 * U, hp / 10));
          _w_quad(ctx, c, F);
        } else if (f === 0 && !o.flat && hp > 18 && hp * Math.abs(c[1][0] - c[0][0]) < 30000) {
          const g = ctx.createLinearGradient(c[3][0], c[3][1], c[0][0], c[0][1]);
          g.addColorStop(0, lighten(fc[0], .07)); g.addColorStop(1, darken(fc[0], .07)); ctx.fillStyle = g; ctx.fill();
        } else { ctx.fillStyle = fc[f]; ctx.fill(); }
      }
      if (lw > .3) { ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.lineJoin = 'round'; ctx.stroke(); }
      if (f === 0 && o.front) { ctx.save(); const s = _w_xf(ctx, c[3], c[2], c[0], w, h); o.front(ctx, w, h, lw / s, s); ctx.restore(); }
      // stitch seam just inside the front face (and the top when it has no studs)
      if ((f === 0 || (f === 4 && !o.studs && !o.topFn)) && !o.wire && !o.rot && o.stitch !== false) {
        const A = c[3], B = c[2], Cc = f === 0 ? c[0] : c[7], hh = f === 0 ? h : d, sx = Math.hypot(B[0] - A[0], B[1] - A[1]), sy = Math.hypot(Cc[0] - A[0], Cc[1] - A[1]);
        if (sx > 60 && sy > (f === 0 ? 38 : 30)) {
          ctx.save(); const s = _w_xf(ctx, A, B, Cc, w, hh);
          const m = clamp(Math.min(w, hh) * .09, 5 * U, 20 * U); rrect(ctx, m, m, w - 2 * m, hh - 2 * m, m * 1.4);
          _w_dash(ctx, lw * .5 / s, o.thread || _w_thread(fc[f]), 13 * U * Math.pow(s, -.4));
          ctx.restore();
        }
      }
      if (f === 2 && o.sideFn) { ctx.save(); const s = _w_xf(ctx, c[3], c[7], c[0], d, h); o.sideFn(ctx, d, h, lw / s, -1); ctx.restore(); }
      if (f === 3 && o.sideFn) { ctx.save(); const s = _w_xf(ctx, c[2], c[6], c[1], d, h); o.sideFn(ctx, d, h, lw / s, 1); ctx.restore(); }
      if (f === 4) {
        if (o.topFn) { ctx.save(); const s = _w_xf(ctx, c[3], c[2], c[7], w, d); o.topFn(ctx, w, d, lw / s); ctx.restore(); }
        if (o.studs) { if (o.rot) _w_studsQuad(ctx, c[3], c[2], c[6], c[7], o.studs, Math.max(1, Math.round(o.studs * d / w * .9)), o.studCol || fc[4], lw); else _w_studsW(ctx, pr, x0, y0 + h, z0, w, d, o.studs, o.studCol || fc[4], lw, o.studR); }
      }
      if (f === 0 && o.gloss && h * k > 14) {
        ctx.save(); _w_xf(ctx, c[3], c[2], c[0], w, h);
        ctx.fillStyle = 'rgba(255,255,255,.26)'; rrect(ctx, w * .06, h * .1, Math.min(w * .3, h * .9), Math.max(3, h * .07), 99); ctx.fill();
        ctx.restore();
      }
    }
    if (o.alpha !== undefined && o.alpha < 1) ctx.restore();
    return { c, vis, k, lw };
  }
  // studs on an unrotated top face, projected per row in world space (perspective-correct, off-screen studs culled)
  function _w_studsW(ctx, pr, x0, Y, z0, w, d, n, col, lw, rk = .28) {
    const sp = w / n, m = Math.max(1, Math.round(d / sp)), spz = d / m, rows = [];
    let total = 0;
    for (let j = 0; j < m && total < 600; j++) {
      const Z = z0 + (j + .5) * spz, p0 = pr(x0, Y, Z), p1 = pr(x0 + sp, Y, Z), za = pr(x0, Y, Z - spz / 2), zb = pr(x0, Y, Z + spz / 2);
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], colW = Math.hypot(dx, dy), rowH = Math.abs(za[1] - zb[1]);
      const rx = colW * rk; if (rx < 1.3) continue;
      const ry = rx * clamp(rowH / colW, .15, .9), pts = [];
      for (let i = 0; i < n; i++) { const x = p0[0] + dx * (i + .5), y = p0[1] + dy * (i + .5); if (x < -rx || x > W + rx || y < -rx * 2 || y > H + rx) continue; pts.push(x, y); }
      if (pts.length) { rows.push([rx, ry, pts]); total += pts.length / 2; }
    }
    if (!rows.length) return;
    _w_btnRows(ctx, rows, col, lw);
  }
  // studs drawn as little sewing buttons: a thin disc with a rim and 4 holes. rows [[rx, ry, [x, y, ...]], ...]
  function _w_btnRows(ctx, rows, col, lw) {
    const bc = lighten(col, .1);
    ctx.beginPath();
    for (const [rx, ry, pts] of rows) { const hh = rx * .2; for (let i = 0; i < pts.length; i += 2) { ctx.moveTo(pts[i] + rx, pts[i + 1] - hh); ctx.ellipse(pts[i], pts[i + 1] - hh * .5, rx, ry, 0, 0, Math.PI); ctx.lineTo(pts[i] - rx, pts[i + 1] - hh); ctx.closePath(); } }
    ctx.fillStyle = darken(col, .2); ctx.fill();
    ctx.beginPath();
    let big = false, huge = false;
    for (const [rx, ry, pts] of rows) { const hh = rx * .2; if (rx > 3) big = true; for (let i = 0; i < pts.length; i += 2) { ctx.moveTo(pts[i] + rx, pts[i + 1] - hh); ctx.ellipse(pts[i], pts[i + 1] - hh, rx, ry, 0, 0, TAU); } }
    ctx.fillStyle = bc; ctx.fill();
    if (lw > .8 && big) { ctx.lineWidth = Math.max(.6, lw * .42); ctx.strokeStyle = mixc(col, INK, .55); ctx.stroke(); }
    // rim + holes on the bigger buttons
    ctx.beginPath();
    for (const [rx, ry, pts] of rows) { if (rx < 5) continue; huge = true; const hh = rx * .2; for (let i = 0; i < pts.length; i += 2) { ctx.moveTo(pts[i] + rx * .7, pts[i + 1] - hh); ctx.ellipse(pts[i], pts[i + 1] - hh, rx * .7, ry * .7, 0, 0, TAU); } }
    if (!huge) return;
    ctx.lineWidth = Math.max(.6, lw * .3); ctx.strokeStyle = darken(col, .08); ctx.stroke();
    ctx.beginPath();
    for (const [rx, ry, pts] of rows) {
      if (rx < 6) continue; const hh = rx * .2, hr = rx * .12, hy = ry * .12;
      for (let i = 0; i < pts.length; i += 2) { const x = pts[i], y = pts[i + 1] - hh; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(x + a * rx * .24 + hr, y + b * ry * .26); ctx.ellipse(x + a * rx * .24, y + b * ry * .26, hr, Math.max(.6, hy), 0, 0, TAU); } }
    }
    ctx.fillStyle = darken(col, .4); ctx.fill();
  }
  // studs on a projected quad a(near-left) b(near-right) c(far-right) d(far-left)
  function _w_studsQuad(ctx, a, b, c, d, n, m, col, lw) {
    const colW = Math.hypot(b[0] - a[0], b[1] - a[1]) / n;
    const rowH = Math.abs(((a[1] + b[1]) - (c[1] + d[1])) / 2) / m;
    if (n * m > 150) { const k = Math.sqrt(150 / (n * m)); n = Math.max(1, Math.floor(n * k)); m = Math.max(1, Math.floor(m * k)); return _w_studsQuad(ctx, a, b, c, d, n, m, col, lw); }
    const rx = colW * .3; if (rx < 1.3) return;
    const ry = rx * clamp(rowH / colW, .18, .9), hh = rx * .42;
    const pts = [];
    for (let j = 0; j < m; j++) {
      const v = (j + .5) / m;
      for (let i = 0; i < n; i++) {
        const u = (i + .5) / n;
        const x = lerp(lerp(a[0], b[0], u), lerp(d[0], c[0], u), v), y = lerp(lerp(a[1], b[1], u), lerp(d[1], c[1], u), v);
        pts.push(x, y);
      }
    }
    _w_btnRows(ctx, [[rx, ry, pts]], col, lw);
  }
  // vertical n-gon prism (cylinder for big n) centred at (X, Z), radius r, from y0 to y1.  o: { col, top, lw, topFn(ctx, path) , rz (z radius) }
  function _w_prism(ctx, pr, X, Z, r, y0, y1, n, col, o = {}) {
    const rz = o.rz ?? r, ph = o.phase ?? Math.PI / n;
    const b = [], t = [];
    for (let i = 0; i < n; i++) { const a = ph + i / n * TAU; b.push(pr(X + Math.cos(a) * r, y0, Z - Math.sin(a) * rz)); t.push(pr(X + Math.cos(a) * r, y1, Z - Math.sin(a) * rz)); }
    const k = pr(X, y0, Z)[2], lw = (o.lw ?? _w_LW) * Math.pow(Math.max(.05, k), .45);
    // side faces facing the camera: orientation of (b_i, b_i+1, t_i+1, t_i)
    const sideCol = o.side || col, sL = lighten(sideCol, .06), sD = darken(sideCol, .22), shc = {};
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, P = [b[i], b[j], t[j], t[i]];
      let a = 0; for (let m = 0; m < 4; m++) { const p = P[m], q = P[(m + 1) & 3]; a += p[0] * q[1] - q[0] * p[1]; }
      if (a <= 0) continue;   // ring is ordered counter-clockwise seen from above, so front faces wind the other way
      const mid = (ph + (i + .5) / n * TAU), sh = .5 + .5 * Math.cos(mid - 2.3);
      ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); ctx.lineTo(P[1][0], P[1][1]); ctx.lineTo(P[2][0], P[2][1]); ctx.lineTo(P[3][0], P[3][1]); ctx.closePath();
      const qk = Math.round((1 - sh) * 12); ctx.fillStyle = shc[qk] || (shc[qk] = mixc(sL, sD, qk / 12)); ctx.fill();
      if (n <= 12 && lw > .3) { ctx.lineWidth = lw; ctx.strokeStyle = o.ink || INK; ctx.lineJoin = 'round'; ctx.stroke(); }
    }
    // silhouette outline for round prisms
    const topVis = t[0][1] > pr(X, y1, Z + rz)[1] - 1e9 && pr(X, y1, Z - rz)[1] > pr(X, y1, Z + rz)[1];
    if (n > 12 && lw > .3) {
      ctx.beginPath();
      // left/right extremes
      let li = 0, ri = 0; for (let i = 1; i < n; i++) { if (b[i][0] < b[li][0]) li = i; if (b[i][0] > b[ri][0]) ri = i; }
      ctx.moveTo(t[li][0], t[li][1]); ctx.lineTo(b[li][0], b[li][1]);
      for (let i = li; i !== ri; i = (i - 1 + n) % n) { const j = (i - 1 + n) % n; ctx.lineTo(b[j][0], b[j][1]); }
      ctx.lineTo(t[ri][0], t[ri][1]);
      ctx.lineWidth = lw; ctx.strokeStyle = o.ink || INK; ctx.lineJoin = 'round'; ctx.stroke();
    }
    if (topVis) {
      ctx.beginPath(); ctx.moveTo(t[0][0], t[0][1]); for (let i = 1; i < n; i++) ctx.lineTo(t[i][0], t[i][1]); ctx.closePath();
      ctx.fillStyle = o.top || lighten(col, .2); ctx.fill();
      if (lw > .3) { ctx.lineWidth = lw; ctx.strokeStyle = o.ink || INK; ctx.lineJoin = 'round'; ctx.stroke(); }
      if (o.topFn) o.topFn(ctx, t, lw);
    }
    return { b, t, lw, k };
  }
  // projected horizontal ellipse (on plane y) as a path
  function _w_ring(ctx, pr, X, Y, Z, rx, rz, n = 40, start = true) {
    if (start) ctx.beginPath();
    for (let i = 0; i <= n; i++) { const a = i / n * TAU, p = pr(X + Math.cos(a) * rx, Y, Z + Math.sin(a) * rz); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    ctx.closePath();
  }
  // projected ground polygon [[X, Z], ...] on plane y
  function _w_gpoly(ctx, pr, pts, Y = 0) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) { const p = pr(pts[i][0], Y, pts[i][1]); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    ctx.closePath();
  }

  // ---------- scene environment ----------
  function _w_env(ctx, cam, t, o, defs = {}) {
    o = Object.assign({}, defs, o || {});
    const T = _w_TOD[o.time] || _w_TOD.afternoon;
    const V = _w_view(cam, 1);
    const E = { ctx, cam, t, o, T, V, seed: o.seed ?? 1, items: [], fgItems: [], decals: [], g: clamp(o.glitch || 0), gstep: Math.floor(t * 9), brk: clamp(o.break || 0) };
    E.pr = (X, Y, Z) => _w_P(V, X, Y, Z);
    E.c = col => _w_tc(T, col);
    E.night = T.lights;
    return E;
  }
  // colour for a keyed block (time tint + glitch swaps)
  function _w_kc(E, col, key) {
    if (E.g > 0 && key !== undefined && _w_h(key, E.gstep) < E.g * .5) return _w_GLITCH[Math.floor(_w_h(key + 7, E.gstep) * _w_GLITCH.length)];
    return E.c(col);
  }
  function _w_goff(E, key) {
    if (!(E.g > 0) || key === undefined || _w_h(key + 3, E.gstep) > E.g * .45) return [0, 0];
    return [(_w_h(key + 11, E.gstep) - .5) * 220 * U * E.g, (_w_h(key + 13, E.gstep) - .5) * 90 * U * E.g];
  }
  const _w_add = (E, z, fn) => E.items.push({ z, fn });
  const _w_addFg = (E, z, fn) => E.fgItems.push({ z, fn });
  // draw items back to front; with depth of field the background (q < .9) is one blurred layer and the foreground another
  function _w_render(ctx, E, items, fgPass) {
    items.sort((a, b) => b.z - a.z);
    let i = 0;
    while (i < items.length) {
      const band = fgPass ? 3 : (_w_ZF / items[i].z < .9 ? 1 : 2);
      let j = i + 1;
      if (!fgPass) while (j < items.length && (_w_ZF / items[j].z < .9 ? 1 : 2) === band) j++;
      else j = items.length;
      const bl = band === 2 ? 0 : CAM.blurAt(E.cam, band === 1 ? .55 : 1.5);
      const a = i, b = j;
      const run = c => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); for (let k = a; k < b; k++) items[k].fn(c); c.restore(); };
      if (bl > .6) layer(ctx, { blur: bl }, run); else run(ctx);
      i = j;
    }
  }
  // finish a set: sky, ground, decals, items, glitch slices; returns the set result
  function _w_finish(E, spots, extra = {}) {
    const ctx = E.ctx;
    _w_render(ctx, E, E.items, false);
    if (E.g > 0) _w_slices(ctx, E);
    const fgItems = E.fgItems;
    return Object.assign({
      floor: FLOOR, spots, horizon: _w_P(E.V, CX, 0, _w_ZF * 40)[1],
      ground: (X, Z, Y = 0) => { const p = _w_P(E.V, X, Y, Z); return p; },
      fg: c => { if (!fgItems.length) return; E.V.pm = 1.8; _w_render(c || ctx, E, fgItems.slice(), true); E.V.pm = 1; },
    }, extra);
  }
  // hacked-server look: horizontal bands of the frame shift sideways
  function _w_slices(ctx, E) {
    const n = Math.round(2 + 7 * E.g);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < n; i++) {
      const y = Math.floor(_w_h(i * 3.1, E.gstep) * H), h = Math.floor((8 + 70 * _w_h(i * 5.7, E.gstep)) * U), dx = Math.round((_w_h(i * 9.3, E.gstep) - .5) * 180 * U * E.g);
      if (Math.abs(dx) < 2) continue;
      ctx.drawImage(ctx.canvas, 0, y, W, h, dx, y, W, h);
      ctx.fillStyle = _w_h(i, E.gstep) < .5 ? 'rgba(255,40,214,.13)' : 'rgba(25,240,255,.13)'; ctx.fillRect(0, y, W, h);
    }
    ctx.restore();
  }

  // ---------- sky ----------
  // full sky for an outdoor set: gradient, stars, sun or moon, the o.sky hook, clouds. o: { time, sky(ctx, cam, t), clouds (0..1 density), seed, sun }
  function _w_sky(ctx, E, so = {}) {
    const T = E.T, V = E.V, cam = E.cam, t = E.t, o = E.o;
    const bl = CAM.blurAt(cam, .15);
    const draw = c => {
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
      const hz = _w_P(V, CX, 0, _w_ZF * 30)[1];
      const top = so.top || T.top, mid = so.mid || T.mid, bot = so.bot || T.bot, gy0 = hz - Math.max(H, W) * .95;
      if (gy0 > 0) { c.fillStyle = top; c.fillRect(0, 0, W, gy0 + 1); }
      _w_vbands(c, 0, W, gy0, hz, so.stops || [[0, top], [.62, mid], [1, bot]]);
      if (so.below) { _w_vbands(c, 0, W, hz, hz + H * .9, [[0, bot], [1, so.below]]); c.fillStyle = so.below; c.fillRect(0, hz + H * .9, W, H * 2); }
      else { c.fillStyle = bot; c.fillRect(0, hz, W, Math.max(0, H - hz)); }
      // stars
      const st = so.stars ?? T.stars;
      if (st > 0) {
        applyCam(c, cam, .04);
        const R = rng(E.seed * 3 + 5);
        c.fillStyle = 'rgba(255,255,255,.9)';
        for (let i = 0; i < 140; i++) {
          const x = -W * .2 + R() * W * 1.4, y = hz - R() * Math.max(H, W) * 1.05, r = (1 + R() * 2.4) * U, tw = .55 + .45 * Math.sin(t * (1.5 + R() * 3) + i);
          if (y > hz - 20 * U) continue;
          c.globalAlpha = st * tw * (.4 + .6 * clamp((hz - y) / (H * .3)));
          if (r > 2.8 * U && i % 4 === 0) { c.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, rr = k % 2 ? r * .35 : r * 2.2; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.fill(); }
          else c.fillRect(x - r / 2, y - r / 2, r, r);
        }
        // stitched-star constellations: little stars joined by a dashed thread
        const RC = rng(E.seed * 11 + 2);
        for (let q = 0; q < 3; q++) {
          const cx0 = W * (.15 + q * .32 + RC() * .1), cy0 = hz - (H * .18 + RC() * H * .25), pts = [];
          for (let m = 0; m < 5; m++) pts.push([cx0 + (m - 2) * 70 * U + RC() * 30 * U, cy0 + (RC() - .5) * 120 * U]);
          c.globalAlpha = st * .55; c.beginPath(); pts.forEach((p, m) => m ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); _w_dash(c, 2 * U, '#CFBC7A', 7 * U);
          c.globalAlpha = st;
          for (const p of pts) { c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 4 * U : 10 * U; c.lineTo(p[0] + Math.cos(a) * rr, p[1] + Math.sin(a) * rr); } c.fillStyle = '#CFB15A'; c.fill(); }
        }
        c.globalAlpha = 1;
      }
      // sun / moon
      if (so.sun !== false) {
        applyCam(c, cam, .06);
        const sx = CX + T.sunAt[0] * W, sy = hz - T.sunAt[1] * (hz - 60 * U) - (T.name === 'evening' ? 0 : 40 * U), sr = (T.moon ? 62 : T.name === 'evening' ? 105 : 78) * U;
        const gg = c.createRadialGradient(sx, sy, sr * .6, sx, sy, sr * 3.6);
        gg.addColorStop(0, rgba(T.glow, T.moon ? .45 : .6)); gg.addColorStop(1, rgba(T.glow, 0));
        c.fillStyle = gg; c.fillRect(sx - sr * 4, sy - sr * 4, sr * 8, sr * 8);
        if (T.moon) {
          // crescent moon with a stitch seam
          const cres = k => { c.beginPath(); c.arc(sx, sy, sr * k, -Math.PI * .62, Math.PI * .62, true); c.arc(sx + sr * .42, sy - sr * .1, sr * .8 * k, Math.PI * .56, -Math.PI * .66, false); c.closePath(); };
          cres(1); c.fillStyle = T.sun; c.fill(); c.lineWidth = 3 * U; c.strokeStyle = rgba(INK, .55); c.lineJoin = 'round'; c.stroke();
          c.save(); c.translate(sx - sr * .06, sy); c.scale(.82, .84); c.translate(-sx, -sy); cres(1); c.restore(); _w_dash(c, 2.4 * U, '#B78E2C', 9 * U);
        } else {
          circle(c, sx, sy, sr); c.fillStyle = T.sun; c.fill();
          circle(c, sx, sy, sr * .84); _w_dash(c, 3 * U, rgba('#C07F0C', .55), 11 * U);
          c.fillStyle = 'rgba(255,255,255,.55)'; circle(c, sx - sr * .3, sy - sr * .3, sr * .24); c.fill();
        }
        if (so.rays) {
          c.save(); c.translate(sx, sy); c.rotate(t * .05); c.fillStyle = rgba('#FFFFFF', .1 * so.rays);
          for (let k = 0; k < 12; k++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.max(W, H) * 1.2, -70 * U); c.lineTo(Math.max(W, H) * 1.2, 70 * U); c.fill(); }
          c.restore();
        }
      }
      c.restore();
    };
    const dens = so.clouds ?? o.clouds ?? 1;
    const all = c => {
      draw(c);
      if (o.sky) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); o.sky(c, cam, t); c.restore(); }
      if (dens > 0) drawC(c);
    };
    // clouds at p .12 .. .3, drifting
      const drawC = c => {
        c.save();
        const hz = _w_Y0;
        for (let layerI = 0; layerI < 2; layerI++) {
          const p = layerI ? .26 : .13;
          applyCam(c, cam, p);
          const zp = 1 + (V.z - 1) * p, cxp = CX + (V.cx - CX) * p, half = W * .75 / zp;
          const slot = (layerI ? 640 : 520) * U, drift = t * (layerI ? 14 : 7) * U;
          const s0 = Math.floor((cxp - half - drift) / slot) - 1, s1 = Math.floor((cxp + half - drift) / slot) + 1;
          for (let s = s0; s <= s1; s++) {
            const h0 = _w_h(s * 1.7 + layerI * 31, E.seed);
            if (h0 > .62 * dens + .05) continue;
            const x = s * slot + drift + _w_h(s, 2 + layerI) * slot * .5;
            const ylo = so.cloudLo ?? .08, yhi = so.cloudHi ?? .92;
            const y = hz - (ylo + (yhi - ylo) * _w_h(s, 9 + layerI)) * (hz + (H - FLOOR) * .2) * (layerI ? .9 : 1.05);
            const sz = (layerI ? 120 : 85) * U * (.7 + .7 * _w_h(s, 4 + layerI));
            WORLDKIT.cloud(c, x, y, sz, s * 7 + layerI * 101, { col: layerI ? T.cloud : mixc(T.cloud, T.mid, .18), sh: T.cloudSh, lw: (layerI ? 3.2 : 2.4) * U });
          }
        }
        c.restore();
      };
    // gradient, sky hook and clouds share one blur layer
    if (bl > .6) layer(ctx, { blur: bl }, all); else all(ctx);
  }

  // ---------- ground ----------
  // the endless ground plane at height Y from the horizon to below the frame, with an atmospheric gradient
  function _w_ground(ctx, E, col, o = {}) {
    const V = E.V, pr = (X, Y, Z) => _w_P(V, X, Y, Z, 1), Y = o.y || 0;
    const far = _w_ZF * (o.far || 25), near = _w_ZF / 7;
    const a = pr(CX - W * 80, Y, far), b = pr(CX + W * 80, Y, far), c = pr(CX + W * 80, Y, near), d = pr(CX - W * 80, Y, near);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath();
    const hz = pr(CX, Y, far)[1], mid = pr(CX, Y, _w_ZF * 2.2)[1], nr = pr(CX, Y, _w_ZF * .7)[1];
    const st = [[0, o.haze || mixc(col, E.T.haze, .35)], [clamp((mid - hz) / Math.max(1, nr - hz), .05, .95), o.mid || col], [1, o.near || darken(col, .06)]];
    if (!V.r) {
      ctx.save(); ctx.clip();
      _w_vbands(ctx, 0, W, hz, Math.max(hz + 2, nr), st);
      ctx.fillStyle = st[2][1]; ctx.fillRect(0, Math.max(hz + 2, nr), W, H * 3);
      ctx.restore();
    } else {
      const g = ctx.createLinearGradient(0, hz, 0, Math.max(hz + 2, nr));
      for (const q of st) g.addColorStop(q[0], q[1]);
      ctx.fillStyle = g; ctx.fill();
    }
    if (o.line !== false) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineWidth = 2 * U; ctx.strokeStyle = rgba(INK, .18); ctx.stroke(); }
    ctx.restore();
    return hz;
  }
  // perspective tile grid on the ground plane: lines every sp from Z0 to Z1, fading toward the horizon
  function _w_ggrid(ctx, E, sp, Z0, Z1, col, alpha, Y = 0, o = {}) {
    const V = E.V, pr = (X, Yy, Z) => _w_P(V, X, Yy, Z, 1);
    const [xa, xb] = _w_xr(V, Math.min(Z1, _w_ZF * 4), .3);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineWidth = (o.lw || 2.2) * U * V.z;
    // three depth bands, each stroked once with a fading colour (opaque when the ground colour is known)
    const bands = [[Z0, Math.min(Z1, Z0 * 3), 1], [Math.min(Z1, Z0 * 3), Math.min(Z1, _w_ZF * 4), .6], [Math.min(Z1, _w_ZF * 4), Z1, .28]];
    for (const [za, zb, k] of bands) {
      if (zb <= za) continue;
      const dsh = o.dash && k > .5;   // stitches only on the near band; far lines stay solid (dashing is costly on a CPU canvas)
      ctx.strokeStyle = o.under ? mixc(o.under, col, alpha * k) : rgba(col, alpha * k);
      ctx.beginPath();
      const zs = [za, lerp(za, zb, .3), zb];
      if (dsh) {
        for (let X = Math.floor(xa / sp) * sp; X <= xb; X += sp) _w_segC(ctx, pr(X, Y, za), pr(X, Y, zb));
        for (let Z = Math.ceil(za / sp) * sp; Z < zb; Z += sp * Math.max(1, Math.floor(Z / (_w_ZF * 1.6)))) _w_segC(ctx, pr(xa - W, Y, Z), pr(xb + W, Y, Z));
      } else {
        for (let X = Math.floor(xa / sp) * sp; X <= xb; X += sp) for (let i = 0; i < 3; i++) { const p = pr(X, Y, zs[i]); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
        for (let Z = Math.ceil(za / sp) * sp; Z < zb; Z += sp * Math.max(1, Math.floor(Z / (_w_ZF * 1.6)))) { const p = pr(xa - W, Y, Z), q = pr(xb + W, Y, Z); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
      }
      if (dsh) { const kk = pr(CX, Y, (za + zb) / 2)[2], dl = Math.max(16 * U, o.dash * kk); ctx.setLineDash([dl, dl * .9]); ctx.lineCap = 'round'; }   // stitched grid
      ctx.stroke();
      if (dsh) ctx.setLineDash([]);
    }
    ctx.restore();
  }
  // add segment a-b to the current path, clipped to the frame (dashing cost grows with off-screen length)
  function _w_segC(ctx, a, b) {
    let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1], m = 12;
    for (const [p, q] of [[-dx, a[0] + m], [dx, W + m - a[0]], [-dy, a[1] + m], [dy, H + m - a[1]]]) {
      if (p === 0) { if (q < 0) return; continue; }
      const r = q / p; if (p < 0) { if (r > t1) return; if (r > t0) t0 = r; } else { if (r < t0) return; if (r < t1) t1 = r; }
    }
    ctx.moveTo(a[0] + dx * t0, a[1] + dy * t0); ctx.lineTo(a[0] + dx * t1, a[1] + dy * t1);
  }
  // felt baseplate: the ground plane sewn from quilt patches (every other patch a shade darker) with stitched seams.
  //   o: { patch (world size), Z0, Z1, alt, thread, haze, y }
  function _w_felt(ctx, E, col, o = {}) {
    const V = E.V, Y = o.y || 0, pr = (X, Yy, Z) => _w_P(V, X, Yy, Z, 1), P = o.patch || 460 * U;
    _w_ground(ctx, E, col, { y: Y, haze: o.haze || mixc(col, E.T.haze, .32), line: o.line });
    const Z0 = o.Z0 || _w_ZF * .3, Z1 = o.Z1 || _w_ZF * 5;
    const alt = o.alt || darken(col, .06), th = o.thread || mixc(col, '#FFFFFF', .6), gr = o.groove || darken(col, .14);
    const zs = [Z0]; for (let Z = Math.ceil(Z0 / P + .001) * P; Z < Z1; Z += P) zs.push(Z); zs.push(Z1);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.lineCap = 'round';
    for (let j = 0; j < zs.length - 1; j++) {
      const za = zs[j], zb = zs[j + 1], fade = clamp(1.2 - (za / _w_ZF) / 5.2), [xa, xb] = _w_xr(V, zb, .25);
      if (fade <= .02 || zb <= za) continue;
      const ja = Math.floor(za / P), i0 = Math.floor(xa / P), i1 = Math.ceil(xb / P);
      // alternate patches
      ctx.beginPath();
      for (let i = i0; i < i1; i++) { if ((i + ja) & 1) continue; const a = pr(i * P, Y, za), b = pr((i + 1) * P, Y, za), c = pr((i + 1) * P, Y, zb), d = pr(i * P, Y, zb); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); }
      ctx.globalAlpha = .85 * fade; ctx.fillStyle = alt; ctx.fill();
      // seams: a soft groove with a dashed thread on it
      ctx.beginPath();
      for (let i = i0; i <= i1; i++) _w_segC(ctx, pr(i * P, Y, za), pr(i * P, Y, zb));
      if (j > 0) _w_segC(ctx, pr(i0 * P, Y, za), pr(i1 * P, Y, za));
      const k = pr(CX, Y, (za + zb) / 2)[2];
      if (za < _w_ZF * 2.6) {
        ctx.globalAlpha = .45 * fade; ctx.lineWidth = Math.max(.8, 6 * U * k); ctx.strokeStyle = gr; ctx.stroke();
        ctx.globalAlpha = .95 * fade; _w_dash(ctx, Math.max(.7, 3.2 * U * k), th, Math.max(5 * U, 15 * U * k));
      } else { ctx.globalAlpha = .5 * fade; ctx.lineWidth = Math.max(.7, 2.4 * U * k); ctx.strokeStyle = th; ctx.stroke(); }
    }
    ctx.globalAlpha = 1; ctx.restore();
  }
  // contact shadow on the ground under an object
  function _w_shadow(ctx, pr, X, Z, rx, rz, a = .16, Y = 0) { _w_ring(ctx, pr, X, Y + 1, Z, rx, rz, 24); ctx.fillStyle = rgba(INK, a); ctx.fill(); }

  // ---------- kit pieces (all take a projector pr: (X, Y up, Z) -> [x, y, scale]) ----------
  // blocky puff cloud, bottom-centre at (x, y), s = size. o: { col, sh, ink, lw, alpha }
  WORLDKIT.cloud = function (ctx, x, y, s, seed = 1, o = {}) {
    const R = rng(seed * 7.31 + 2), n = 2 + Math.floor(R() * 3), parts = [];
    let tw = 0; const ws = [];
    for (let i = 0; i < n; i++) { const pw = (.62 + R() * .5) * s; ws.push(pw); tw += pw * .74; }
    tw += ws[n - 1] * .26;
    let px = -tw / 2;
    for (let i = 0; i < n; i++) {
      const pw = ws[i], mid = 1 - Math.abs(i - (n - 1) / 2) / n, ph = (.5 + R() * .35 + mid * .5) * s;
      parts.push([px, -ph - .22 * s, pw, ph + .22 * s, pw * .44]); px += pw * .74;
    }
    parts.push([-tw / 2 - .18 * s, -.5 * s, tw + .36 * s, .5 * s, .25 * s]);
    const col = o.col || '#FFFFFF', sh = o.sh || '#89A8C8', lw = o.lw ?? 3 * U;
    ctx.save(); ctx.translate(x, y);
    if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
    ctx.beginPath(); for (const p of parts) ctx.roundRect(p[0], p[1], p[2], p[3], p[4]);
    if (lw > 0) { ctx.lineWidth = lw * 2; ctx.strokeStyle = o.ink || mixc(sh, INK, .3); ctx.lineJoin = 'round'; ctx.stroke(); }
    ctx.fillStyle = sh; ctx.fill();
    ctx.beginPath(); for (const p of parts) ctx.roundRect(p[0], p[1], p[2], p[3] - .17 * s, p[4]);
    ctx.fillStyle = mixc(col, sh, .3); ctx.fill();
    ctx.beginPath(); for (const p of parts) ctx.roundRect(p[0], p[1], p[2], p[3] - .27 * s, p[4]);
    ctx.fillStyle = col; ctx.fill();
    // stitch seam: along the base and over the tallest puff
    if (s > 14 && o.stitch !== false) {
      let ti = 0; for (let i = 1; i < n; i++) if (parts[i][1] < parts[ti][1]) ti = i;
      const tp = parts[ti], rr = tp[4] - .1 * s;
      ctx.beginPath(); ctx.moveTo(-tw / 2 + .02 * s, -.4 * s); ctx.lineTo(tw / 2 - .02 * s, -.4 * s);
      if (rr > 4) { ctx.moveTo(tp[0] + tp[2] / 2 + Math.cos(Math.PI + .5) * rr, tp[1] + tp[4] + Math.sin(Math.PI + .5) * rr); ctx.arc(tp[0] + tp[2] / 2, tp[1] + tp[4], rr, Math.PI + .5, TAU - .5); }
      _w_dash(ctx, Math.max(1, s * .022), mixc(sh, col, .3), Math.max(3, s * .09));
    }
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(parts[0][0] + parts[0][2] * .45, parts[0][1] + parts[0][3] * .28, parts[0][2] * .22, s * .07, -.2, 0, TAU); ctx.fill();
    ctx.restore();
  };
  // stud grid on a flat front-facing rect (for 2D blocks): WORLDKIT.studs(ctx, x, y, w, h, col, {n})
  WORLDKIT.studs = function (ctx, x, y, w, h, col, o = {}) {
    const n = o.n || Math.max(1, Math.round(w / (40 * U))), m = o.m || Math.max(1, Math.round(n * h / w));
    _w_studsQuad(ctx, [x, y + h], [x + w, y + h], [x + w, y], [x, y], n, m, col, o.lw ?? 3 * U);
  };
  // 3/4 block in 2D: front face (x, y, w, h) (y = top), depth d, perspective toward o.vp = [vx, vy] (default world horizon centre)
  WORLDKIT.block = function (ctx, x, y, w, h, d, col, o = {}) {
    const vp = o.vp || [CX, _w_Y0];
    return _w_block(ctx, _w_pr2(vp[0], vp[1], y + h), x, 0, 0, w, h, d, col, o);
  };

  // tree: kind 'block' (stacked stud cubes) | 'ball' | 'palm' | 'pine'; base at (X, Z), size s (canopy width)
  function _w_tree(ctx, pr, X, Z, s, seed, o = {}) {
    const R = rng(seed * 5.1 + 3), kind = o.kind || 'block', c = o.c || (x => x), t = o.t || 0;
    const leaf = c(o.leaf || _w_LEAF[Math.floor(R() * _w_LEAF.length)]), trunk = c(o.trunk || '#AD6B30');
    const sway = Math.sin(t * 1.3 + seed) * .03;
    if (kind === 'ball' || kind === 'pompom') {
      // yarn pom-pom on a little stick
      _w_block(ctx, pr, X - s * .06, 0, Z - s * .06, s * .12, s * .7, s * .12, trunk, { lw: o.lw, stitch: false });
      const p = pr(X, s * 1.05, Z), r = s * .52 * p[2], lw = (o.lw ?? _w_LW) * Math.pow(p[2], .45), nb = 18;
      let g = leaf;
      if (r > 40) { g = ctx.createRadialGradient(p[0] - r * .35, p[1] - r * .4, r * .1, p[0], p[1], r * 1.05); g.addColorStop(0, lighten(leaf, .32)); g.addColorStop(.7, leaf); g.addColorStop(1, darken(leaf, .14)); }
      ctx.beginPath();
      for (let i = 0; i <= nb * 3; i++) { const a = i / (nb * 3) * TAU + seed, rr = r * (1 + .03 * Math.cos(i / 3 * TAU)); i ? ctx.lineTo(p[0] + Math.cos(a) * rr, p[1] + Math.sin(a) * rr) : ctx.moveTo(p[0] + Math.cos(a) * rr, p[1] + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      if (r > 14) {
        // yarn strands wound across the ball (half-ellipses centred in the ball stay inside it, no clip needed)
        ctx.lineWidth = Math.max(1, r * .045); ctx.strokeStyle = darken(leaf, .2); ctx.lineCap = 'round'; ctx.beginPath();
        for (let k = 0; k < 3; k++) { const rot = seed * .7 + k * 1.05, ra = r * (.9 - k * .12); ctx.moveTo(p[0] + Math.cos(rot) * ra, p[1] + Math.sin(rot) * ra); ctx.ellipse(p[0], p[1], ra, r * (.4 + k * .1), rot, 0, Math.PI); }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,.38)'; ellipse(ctx, p[0] - r * .38, p[1] - r * .42, r * .22, r * .12, -.6); ctx.fill();
      return;
    }
    if (kind === 'palm') {
      const p0 = pr(X, 0, Z), k = p0[2], lw = (o.lw ?? _w_LW) * Math.pow(k, .45), hgt = s * 1.5;
      ctx.save(); ctx.translate(p0[0], p0[1]); ctx.scale(k, k); ctx.rotate(sway);
      ctx.lineJoin = 'round';
      for (let i = 0; i < 6; i++) { const y0 = -i * hgt / 6, y1 = -(i + 1) * hgt / 6, bx = Math.sin(i * .5) * s * .06; rrect(ctx, bx - s * .07, y1, s * .14, hgt / 6 + 2, 4 * U); ctx.fillStyle = i % 2 ? trunk : lighten(trunk, .12); ctx.fill(); ctx.lineWidth = lw / k; ctx.strokeStyle = INK; ctx.stroke(); }
      const top = -hgt, tx = Math.sin(3) * s * .06;
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * .52 + Math.sin(t * 1.6 + i) * .04, L = s * (.7 + (i % 2) * .15);
        ctx.save(); ctx.translate(tx, top); ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * .5, -s * .22, L, s * .12); ctx.quadraticCurveTo(L * .5, s * .02, 0, 0);
        ctx.fillStyle = i % 2 ? leaf : lighten(leaf, .1); ctx.fill(); ctx.lineWidth = lw / k; ctx.strokeStyle = INK; ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    if (kind === 'pine') {
      _w_block(ctx, pr, X - s * .08, 0, Z - s * .08, s * .16, s * .4, s * .16, trunk, { lw: o.lw });
      for (let i = 0; i < 3; i++) { const w = s * (1 - i * .27); _w_block(ctx, pr, X - w / 2, s * (.35 + i * .38), Z - w / 2, w, s * .4, w, leaf, { lw: o.lw, studs: i === 2 ? 2 : 0 }); }
      return;
    }
    // block tree
    _w_block(ctx, pr, X - s * .1, 0, Z - s * .1, s * .2, s * .62, s * .2, trunk, { lw: o.lw, stitch: false });
    const w1 = s, w2 = s * (.55 + R() * .2), off = (R() - .5) * s * .2;
    // quilted diamonds: lines clipped to the face by construction (u from 0 to fw), solid thin thread
    const quilt = (cc, fw, fh, l) => { cc.beginPath(); const st = fw / 3; for (let u = st; u < fw; u += st) { cc.moveTo(u, 0); cc.lineTo(Math.min(fw, u + fh), Math.min(fh, fw - u)); cc.moveTo(u, 0); cc.lineTo(Math.max(0, u - fh), Math.min(fh, u)); } cc.moveTo(0, 0); cc.lineTo(Math.min(fw, fh), Math.min(fh, fw)); cc.moveTo(fw, 0); cc.lineTo(Math.max(0, fw - fh), Math.min(fh, fw)); cc.lineWidth = l * .45; cc.strokeStyle = darken(leaf, .14); cc.stroke(); };
    _w_block(ctx, pr, X - w1 / 2, s * .55, Z - w1 / 2, w1, s * .62, w1, leaf, { lw: o.lw, studs: o.studs ?? 3, gloss: true, front: quilt, stitch: false });
    _w_block(ctx, pr, X - w2 / 2 + off, s * 1.17, Z - w2 / 2, w2, s * .42, w2, lighten(leaf, .06), { lw: o.lw, studs: 2, stitch: false });
  }
  // 2D block tree: WORLDKIT.blockTree(ctx, x, y, s, seed, {kind, leaf, trunk, vp, t})
  WORLDKIT.blockTree = function (ctx, x, y, s, seed = 1, o = {}) {
    const vp = o.vp || [CX, _w_Y0];
    _w_tree(ctx, _w_pr2(vp[0], vp[1], y), x, s * .5, s, seed, o);
  };

  // truss tower (lattice) with an optional glowing orb on top
  function _w_truss(ctx, pr, X, Z, w, h, o = {}) {
    const col = o.col || '#7D8EAB', lit = o.lit ?? 0, orb = o.orb ?? '#1DB3CF';
    const lat = (c, ww, hh, lw) => {
      c.strokeStyle = INK; c.lineWidth = lw * 1.6; c.strokeRect(0, 0, ww, hh);
      c.strokeStyle = col; c.lineWidth = lw * .9; c.strokeRect(0, 0, ww, hh);
      const n = Math.max(1, Math.round(hh / ww));
      c.beginPath();
      for (let i = 0; i < n; i++) { const y0 = i * hh / n, y1 = (i + 1) * hh / n; c.moveTo(0, y0); c.lineTo(ww, y1); c.moveTo(ww, y0); c.lineTo(0, y1); c.moveTo(0, y1); c.lineTo(ww, y1); }
      c.strokeStyle = INK; c.lineWidth = lw * 1.1; c.stroke(); c.strokeStyle = col; c.lineWidth = lw * .5; c.stroke();
    };
    const base = o.base || 0;
    _w_block(ctx, pr, X - w / 2, base, Z - w / 2, w, h, w, col, { wire: true, lw: 0, front: (c, ww, hh, lw) => lat(c, ww, hh, Math.max(lw, 1.6 * U / Math.max(.2, pr(X, 0, Z)[2]))), sideFn: (c, dd, hh, lw) => lat(c, dd, hh, Math.max(lw, 1.6 * U / Math.max(.2, pr(X, 0, Z)[2]))) });
    if (orb) {
      const p = pr(X, base + h + w * .45, Z), r = w * .42 * p[2];
      if (lit > 0) { const g = ctx.createRadialGradient(p[0], p[1], r * .5, p[0], p[1], r * 4); g.addColorStop(0, rgba(orb, .5 * lit)); g.addColorStop(1, rgba(orb, 0)); ctx.fillStyle = g; ctx.fillRect(p[0] - r * 4, p[1] - r * 4, r * 8, r * 8); }
      circle(ctx, p[0], p[1], r); ctx.fillStyle = orb; ctx.fill(); ctx.lineWidth = _w_LW * .8 * Math.pow(p[2], .45); ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.6)'; circle(ctx, p[0] - r * .3, p[1] - r * .3, r * .3); ctx.fill();
    }
  }
  // lamp post
  function _w_lamp(ctx, pr, X, Z, h, lit, col = '#CF9F3C') {
    _w_block(ctx, pr, X - 9 * U, 0, Z - 9 * U, 18 * U, h, 18 * U, '#846BB7', { lw: 3.4 * U });
    const p = pr(X, h + 22 * U, Z), r = 24 * U * p[2];
    if (lit > 0) { const g = ctx.createRadialGradient(p[0], p[1], r * .4, p[0], p[1], r * 5); g.addColorStop(0, rgba(col, .55 * lit)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.fillRect(p[0] - r * 5, p[1] - r * 5, r * 10, r * 10); }
    circle(ctx, p[0], p[1], r); ctx.fillStyle = lit > .5 ? lighten(col, .5) : col; ctx.fill(); ctx.lineWidth = 3.4 * U * Math.pow(p[2], .45); ctx.strokeStyle = INK; ctx.stroke();
  }

  // felt grass lip on a front face: scalloped edge with a stitch line (face-local coords)
  function _w_scallopFelt(cx, fw, fh, l, grass, k = .34) {
    const n = Math.max(4, Math.round(fw / Math.max(1, fh * .5))), sw = fw / n;
    cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(fw, 0); cx.lineTo(fw, fh * k);
    for (let i = n - 1; i >= 0; i--) cx.arc((i + .5) * sw, fh * k, sw / 2, 0, Math.PI);
    cx.closePath(); cx.fillStyle = grass; cx.fill();
    cx.beginPath(); for (let i = 0; i < n; i++) cx.arc((i + .5) * sw, fh * k, sw / 2, 0, Math.PI, false); cx.lineWidth = l * .6; cx.strokeStyle = INK; cx.stroke();
    cx.beginPath(); cx.moveTo(sw * .2, fh * k * .55); cx.lineTo(fw - sw * .2, fh * k * .55); _w_dash(cx, l * .4, _w_thread(grass), Math.max(sw * .18, 2));
  }
  // thread spool standing at (X, Z): wooden flanges, a body wound with thread. o: { wood, lines, top (fn(ctx, p, k) at the top centre), lw, rf (flange radius) }
  function _w_spool(ctx, pr, X, Z, r, y0, h, thread, o = {}) {
    const wood = o.wood || _w_WOOD, fh = Math.min(h * .09, r * .45), rf = o.rf ?? r * 1.28, n = o.n || 16;
    _w_prism(ctx, pr, X, Z, rf, y0, y0 + fh, n, wood, { top: lighten(wood, .15), lw: o.lw });
    const B = _w_prism(ctx, pr, X, Z, r, y0 + fh, y0 + h - fh, n, thread, { top: thread, lw: o.lw });
    // wound thread: front half-rings
    const nl = o.lines ?? Math.max(3, Math.min(14, Math.round((h - 2 * fh) / (r * .5))));
    if (nl > 0 && B.k * r > 6) {
      ctx.beginPath();
      for (let i = 1; i < nl; i++) { const Y = y0 + fh + (h - 2 * fh) * i / nl; for (let m = 0; m <= 12; m++) { const a = Math.PI + m / 12 * Math.PI, q = pr(X + Math.cos(a) * r, Y, Z + Math.sin(a) * r); m ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } }
      ctx.lineWidth = Math.max(.8, B.lw * .42); ctx.strokeStyle = darken(thread, .16); ctx.stroke();
    }
    _w_prism(ctx, pr, X, Z, rf, y0 + h - fh, y0 + h, n, wood, { top: lighten(wood, .15), lw: o.lw, topFn: (c, tp, lw) => { _w_ring(c, pr, X, y0 + h + 1, Z, r * .32, r * .32, 16); c.fillStyle = darken(wood, .35); c.fill(); } });
    if (o.top) { const p = pr(X, y0 + h, Z); o.top(ctx, p, p[2]); }
  }
  // ribbon bunting: a sagging thread from A to B ([X, Y, Z]) with n candy pennants. o: { sag, size, seed, cols }
  function _w_bunting(ctx, pr, A, B, n, o = {}) {
    const sag = o.sag ?? 120 * U, sz = o.size ?? 70 * U, cols = o.cols || _w_CANDY, pts = [];
    for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push(pr(lerp(A[0], B[0], u), lerp(A[1], B[1], u) - sag * 4 * u * (1 - u), lerp(A[2], B[2], u))); }
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
    const k0 = pts[12][2]; ctx.lineWidth = Math.max(1, 3 * U * Math.pow(k0, .6)); ctx.strokeStyle = INK; ctx.stroke();
    for (let i = 0; i < n; i++) {
      const u = (i + .5) / n, j = Math.min(23, Math.floor(u * 24)), f = u * 24 - j, a = pts[j], b = pts[j + 1];
      const x = lerp(a[0], b[0], f), y = lerp(a[1], b[1], f), k = lerp(a[2], b[2], f), hw = sz * .42 * k, hh = sz * k;
      const sw = Math.sin((o.t || 0) * 2.4 + i * 1.3) * .08;
      ctx.beginPath(); ctx.moveTo(x - hw, y); ctx.lineTo(x + hw, y); ctx.lineTo(x + hh * sw, y + hh); ctx.closePath();
      const col = cols[(i + (o.seed || 0)) % cols.length]; ctx.fillStyle = col; ctx.fill();
      ctx.lineWidth = Math.max(.8, 3.2 * U * Math.pow(k, .45)); ctx.strokeStyle = INK; ctx.stroke();
      if (hh > 40) { ctx.beginPath(); ctx.moveTo(x - hw * .62, y + hh * .14); ctx.lineTo(x + hw * .62, y + hh * .14); ctx.lineTo(x + hh * sw * .8, y + hh * .76); ctx.closePath(); _w_dash(ctx, Math.max(.7, 1.8 * U * k), _w_thread(col), Math.max(2, 7 * U * k)); }
    }
    ctx.restore();
  }
  // floating island (grass slab, stepped dirt underside, a tree) centred at X, top at Y, depth centre Z
  function _w_island(ctx, pr, X, Y, Z, w, seed, o = {}) {
    const c = o.c || (x => x), R = rng(seed * 3.7 + 1), d = w * (.55 + R() * .2);
    const grass = c(o.grass || '#65BD7F'), dirt = c(o.dirt || '#C0894E'), stone = c(o.stone || '#8978B5');
    let ww = w, dd = d, y = Y - w * .16;
    _w_block(ctx, pr, X - ww / 2, y, Z - dd / 2, ww, w * .16, dd, dirt, { top: grass, faceCols: [dirt, darken(dirt, .14), darken(dirt, .08), darken(dirt, .2), grass, darken(dirt, .3)], studs: o.studs ?? Math.max(2, Math.round(w / (90 * U))), lw: o.lw, front: (cx, fw, fh, lw) => _w_scallopFelt(cx, fw, fh, lw, grass), stitch: false });
    for (let i = 0; i < 3; i++) {
      const k = .78 - i * .22, h = w * (.14 + R() * .06);
      const w2 = ww * k, d2 = dd * (.8 - i * .15);
      y -= h; _w_block(ctx, pr, X - w2 / 2 + (R() - .5) * w * .08, y, Z - d2 / 2, w2, h, d2, i === 2 ? stone : dirt, { lw: o.lw });
    }
    if (o.tree !== false && R() < .8) _w_tree(ctx, pr, X + (R() - .5) * w * .4, Z, w * (.22 + R() * .08), seed + 3, { c, kind: R() < .5 ? 'block' : 'ball', lw: o.lw, studs: 2, t: o.t, base: Y });
  }
  // WORLDKIT.island(ctx, x, y, w, seed, {vp, grass, dirt, stone, tree, t}): floating island, top centre at (x, y)
  WORLDKIT.island = function (ctx, x, y, w, seed = 1, o = {}) { const vp = o.vp || [CX, _w_Y0]; _w_island(ctx, _w_pr2(vp[0], vp[1], y), x, 0, w * .35, w, seed, o); };

  // spawn pad: slab with target rings, pulse ring, optional light beam. returns top Y.  o: { col, ring, t, glow, lit }
  function _w_pad(ctx, pr, X, Z, w, o = {}) {
    const h = o.h ?? w * .12, t = o.t || 0, ring = o.ring || '#CF7B94', top = o.top || '#FFF6E0';
    _w_shadow(ctx, pr, X, Z, w * .62, w * .55, .14);
    // a giant sewing button: thick disc, raised rim, four holes and a cross of thread
    const r = w * .5;
    _w_prism(ctx, pr, X, Z, r, 0, h, 32, o.col || darken(top, .12), { top, lw: o.lw });
    const k = pr(X, h, Z)[2], lw = (o.lw ?? _w_LW) * Math.pow(k, .45);
    _w_ring(ctx, pr, X, h + 1, Z, r * .8, r * .8, 36); ctx.lineWidth = w * .05 * k; ctx.strokeStyle = rgba(ring, .9); ctx.stroke();
    _w_ring(ctx, pr, X, h + 1, Z, r * .8, r * .8, 36); _w_dash(ctx, Math.max(1, w * .012 * k), '#FFFFFF', Math.max(3, w * .04 * k));
    _w_ring(ctx, pr, X, h + 1, Z, r * .92, r * .92, 36); ctx.lineWidth = lw * .6; ctx.strokeStyle = rgba(INK, .3); ctx.stroke();
    const hp = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => pr(X + a * r * .2, h + 1, Z + b * r * .2)), hr = r * .085 * k, hy = Math.max(1, hr * .55);
    ctx.beginPath(); for (const q of hp) { ctx.moveTo(q[0] + hr, q[1]); ctx.ellipse(q[0], q[1], hr, hy, 0, 0, TAU); } ctx.fillStyle = darken(top, .45); ctx.fill();
    ctx.beginPath(); ctx.moveTo(hp[0][0], hp[0][1]); ctx.lineTo(hp[2][0], hp[2][1]); ctx.moveTo(hp[1][0], hp[1][1]); ctx.lineTo(hp[3][0], hp[3][1]);
    ctx.lineCap = 'round'; ctx.lineWidth = hr * .9; ctx.strokeStyle = ring; ctx.stroke();
    // pulse ring
    const ph = (t * .7) % 1;
    _w_ring(ctx, pr, X, h + 2, Z, w * (.35 + ph * .5), w * (.35 + ph * .5), 36); ctx.lineWidth = Math.max(1, 6 * U * k * (1 - ph)); ctx.strokeStyle = rgba(lighten(ring, .4), .8 * (1 - ph)); ctx.stroke();
    const glow = o.glow ?? 0;
    if (glow > 0) {
      const b = pr(X, h, Z), tp = pr(X, h + w * 3.2, Z), hw = w * .42 * k;
      const g = ctx.createLinearGradient(0, b[1], 0, tp[1]); g.addColorStop(0, rgba('#74BFCF', .6 * glow)); g.addColorStop(1, rgba('#74BFCF', 0));
      ctx.fillStyle = g; ctx.fillRect(b[0] - hw, tp[1], hw * 2, b[1] - tp[1]);
      ctx.fillStyle = rgba('#FFFFFF', .5 * glow);
      for (let i = 0; i < 10; i++) { const u = (i * .137 + t * .5) % 1, x = b[0] + (_w_h(i, 3) - .5) * hw * 1.6, y = lerp(b[1], tp[1], u), r = 5 * U * k * (1 - u); ctx.beginPath(); ctx.moveTo(x, y - r * 2); ctx.lineTo(x + r * .6, y); ctx.lineTo(x, y + r * 2); ctx.lineTo(x - r * .6, y); ctx.fill(); }
    }
    return h;
  }
  // WORLDKIT.pad(ctx, x, y, w, t, {vp, ring, glow 0..1 beam, h}): spawn pad, front centre at (x, y); returns its height
  WORLDKIT.pad = function (ctx, x, y, w, t = 0, o = {}) { const vp = o.vp || [CX, _w_Y0]; return _w_pad(ctx, _w_pr2(vp[0], vp[1], y), x, w * .5, w, Object.assign({ t }, o)); };
  // WORLDKIT.truss(ctx, x, y, w, h, {vp, col, orb, lit}): lattice tower standing at (x, y)
  WORLDKIT.truss = function (ctx, x, y, w, h, o = {}) { const vp = o.vp || [CX, _w_Y0]; _w_truss(ctx, _w_pr2(vp[0], vp[1], y), x, w * .5, w, h, o); };

  // sign text in face-local coords, auto-fit to width
  function _w_label(ctx, str, x, y, maxW, size, fill = '#FFFFFF', lw = 0, font = TITLE) {
    ctx.font = `400 ${size}px "${font}"`;
    const m = ctx.measureText(str).width, s = m > maxW ? size * maxW / m : size;
    text(ctx, str, x, y, s, fill, INK, lw > 0 ? Math.max(lw, s * .16) : 0, font, 400);
  }
  // little icons for portals
  function _w_icon(ctx, kind, x, y, s, lw) {
    ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = INK;
    if (kind === 'egg') { ellipse(ctx, x, y, s * .36, s * .46); ctx.fillStyle = '#CFBA80'; ctx.fill(); ctx.stroke(); ctx.fillStyle = '#CF2774'; circle(ctx, x - s * .1, y - s * .12, s * .08); ctx.fill(); circle(ctx, x + s * .14, y + s * .08, s * .1); ctx.fill(); circle(ctx, x - s * .08, y + s * .22, s * .06); ctx.fill(); }
    else if (kind === 'pizza') { ctx.beginPath(); ctx.moveTo(x - s * .42, y - s * .3); ctx.quadraticCurveTo(x, y - s * .5, x + s * .42, y - s * .3); ctx.lineTo(x, y + s * .45); ctx.closePath(); ctx.fillStyle = '#CFA53C'; ctx.fill(); ctx.stroke(); ctx.fillStyle = '#C01A0C'; circle(ctx, x - s * .1, y - s * .15, s * .08); ctx.fill(); circle(ctx, x + s * .12, y - s * .1, s * .07); ctx.fill(); circle(ctx, x, y + s * .12, s * .07); ctx.fill(); }
    else if (kind === 'flag') { seg(ctx, x - s * .25, y + s * .45, x - s * .25, y - s * .45, lw * 1.2); ctx.beginPath(); ctx.moveTo(x - s * .25, y - s * .45); ctx.lineTo(x + s * .4, y - s * .28); ctx.lineTo(x - s * .25, y - s * .08); ctx.closePath(); ctx.fillStyle = '#3BBB6B'; ctx.fill(); ctx.stroke(); }
    else if (kind === 'hammer') { ctx.save(); ctx.translate(x, y); ctx.rotate(-.6); rrect(ctx, -s * .07, -s * .2, s * .14, s * .65, 3); ctx.fillStyle = '#AC6020'; ctx.fill(); ctx.stroke(); rrect(ctx, -s * .32, -s * .42, s * .64, s * .24, 4); ctx.fillStyle = '#8A9AB3'; ctx.fill(); ctx.stroke(); ctx.restore(); }
    else if (kind === 'bag') { rrect(ctx, x - s * .34, y - s * .2, s * .68, s * .6, s * .08); ctx.fillStyle = '#CF1C6E'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y - s * .2, s * .17, Math.PI, 0); ctx.stroke(); }
    else if (kind === 'star') { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * .2 : s * .46; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fillStyle = '#CFAB36'; ctx.fill(); ctx.stroke(); }
    else if (kind === 'joy') { rrect(ctx, x - s * .45, y - s * .22, s * .9, s * .44, s * .2); ctx.fillStyle = '#3C1BCF'; ctx.fill(); ctx.stroke(); ctx.fillStyle = '#FFF'; circle(ctx, x + s * .22, y, s * .07); ctx.fill(); ctx.fillRect(x - s * .3, y - s * .03, s * .18, s * .06); ctx.fillRect(x - s * .24, y - s * .09, s * .06, s * .18); }
    else if (kind === 'cup') { rrect(ctx, x - s * .28, y - s * .3, s * .5, s * .62, s * .1); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(x + s * .24, y, s * .14, -1.4, 1.4); ctx.stroke(); }
  }

  // ---------- buildings ----------
  const _w_BTYPES = {
    SHOP: { col: '#F0DA6C', roof: '#ED85AF', awn: ['#ED85AF', '#FFF6E0'], icon: 'bag', kind: 'shop', plate: '#BB2F4F' },
    OBBY: { col: '#8ADB58', roof: '#5FB181', icon: 'flag', kind: 'portal', plate: '#409074', swirl: '#5CC890' },
    'BUILD!': { col: '#59B5EB', roof: '#3878C4', icon: 'hammer', kind: 'portal', plate: '#1654B1', swirl: '#74ABCF' },
    PIZZA: { col: '#F09D73', roof: '#C84F44', awn: ['#C84F44', '#FFF6E0'], icon: 'pizza', kind: 'shop', plate: '#B73415' },
    'PET HATCH': { col: '#A481F0', roof: '#7D56C0', icon: 'egg', kind: 'portal', plate: '#5C2AAD', swirl: '#CF7FBC' },
    ARCADE: { col: '#5CDBCC', roof: '#43B1A2', icon: 'joy', kind: 'portal', plate: '#128E99', swirl: '#CFBA55' },
    CAFE: { col: '#CF9B5A', roof: '#C17935', awn: ['#5CDBCC', '#FFF6E0'], icon: 'cup', kind: 'shop', plate: '#AD5C17' },
    QUEST: { col: '#CFBA7A', roof: '#ED85AF', awn: ['#A481F0', '#FFF6E0'], icon: 'star', kind: 'shop', plate: '#B73158' },
  };
  function _w_swirl(ctx, x, y, rw, rh, t, col) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rw, rh));
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(.35, lighten(col, .35)); g.addColorStop(1, darken(col, .25));
    ctx.fillStyle = g; ctx.fillRect(x - rw, y - rh, rw * 2, rh * 2);
    ctx.save(); ctx.translate(x, y); ctx.scale(rw, rh); ctx.rotate(t * 2.2);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = .07; ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) { ctx.rotate(TAU / 4); ctx.beginPath(); for (let i = 0; i <= 20; i++) { const a = i / 20 * 3.2, r = .08 + i / 20 * .9; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.stroke(); }
    ctx.restore();
  }
  // procedural building. X = front centre, Z = front plane depth, w x h x d world units.
  //   o: { kind 'tower'|'shop'|'portal'|'house'|'block', col, roof, sign, icon, lit 0..1, door 0..1 (portal doors open), t, c (colour fn),
  //        haze 0..1 + hazeCol, detail 0..2, lw, awn [a, b], plate, swirl, brk (crack 0..1) }
  function _w_building(ctx, pr, X, Z, w, h, d, seed, o = {}) {
    const R = rng(seed * 9.13 + 4), kind = o.kind || 'tower', t = o.t || 0, lit = o.lit || 0, det = o.detail ?? 2;
    const hz = o.haze || 0, hc = o.hazeCol || '#9ACFFF';
    const C = col => { let v = o.c ? o.c(col) : col; return hz > 0 ? mixc(v, hc, hz) : v; };
    const pal = ['#ED85AF', '#59B5EB', '#A481F0', '#5CDBCC', '#F0DA6C', '#F09D73', '#8ADB58', '#CA82B4'];
    const col = C(o.col || pal[Math.floor(R() * pal.length)]), roofC = C(o.roof || darken(o.col || pal[Math.floor(R() * pal.length)], .1));
    const lw = o.lw ?? _w_LW, x0 = X - w / 2;
    const winC = lit > 0 ? mixc('#74A7CF', '#CFB14D', lit) : C('#7DABCF');
    const arch = (c, x, y, w2, h2) => { const rr = Math.min(w2 / 2, h2 * .6); c.beginPath(); c.moveTo(x, y + h2); c.lineTo(x, y + rr); c.arc(x + w2 / 2, y + rr, w2 / 2, Math.PI, 0); c.lineTo(x + w2, y + h2); c.closePath(); };
    const crack = o.brk || 0;
    const crackFn = (c, fw, fh, l) => {
      if (crack <= 0) return;
      const r = rng(seed * 2.3 + 7); c.strokeStyle = INK; c.lineWidth = l * 1.1; c.lineCap = 'round'; c.lineJoin = 'round';
      for (let k = 0; k < 3; k++) { let x = fw * (.2 + r() * .6), y = fh * (.15 + r() * .5); c.beginPath(); c.moveTo(x, y); const n = 2 + Math.floor(crack * 5); for (let i = 0; i < n; i++) { x += (r() - .5) * fw * .25; y += fh * .09 * (1 + r()); c.lineTo(x, y); } c.stroke(); }
    };
    if (kind === 'tower' || kind === 'block') {
      const front = (c, fw, fh, l) => {
        if (det >= 1) {
          const cols = Math.max(2, Math.round(fw / (150 * U))), rows = Math.max(2, Math.round(fh / (190 * U)));
          const cw = fw / cols, rh = fh / rows;
          for (let j = 0; j < rows; j++) {
            if (det >= 2) { c.fillStyle = rgba('#FFFFFF', .18); c.fillRect(0, j * rh, fw, rh * .1); }
            for (let i = 0; i < cols; i++) {
              const wx = i * cw + cw * .2, wy = j * rh + rh * .24, ww = cw * .6, wh = rh * .54;
              const on = lit > 0 && _w_h(seed * 31 + i * 7 + j * 13) < .7;
              c.fillStyle = on ? mixc(C('#7DABCF'), '#CFB150', lit) : C('#7DABCF');
              if (det >= 2) { arch(c, wx, wy, ww, wh); c.fill(); c.lineWidth = l * .7; c.strokeStyle = INK; c.stroke(); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(wx + ww * .2, wy + wh * .35, ww * .14, wh * .5); }
              else { c.beginPath(); c.roundRect(wx, wy, ww, wh, [ww / 2, ww / 2, 0, 0]); c.fill(); }
            }
          }
        }
        crackFn(c, fw, fh, l);
      };
      _w_block(ctx, pr, x0, 0, Z, w, h, d, col, { lw, front, sideFn: det >= 1 ? (c, dd, hh, l) => { const rows = Math.max(2, Math.round(hh / (190 * U))); for (let j = 0; j < rows; j++) { c.fillStyle = C(darken('#7DABCF', .15)); c.fillRect(dd * .25, j * hh / rows + hh / rows * .24, dd * .5, hh / rows * .54); } } : null, gloss: det >= 2 });
      _w_block(ctx, pr, x0 - w * .04, h, Z - w * .04, w * 1.08, Math.min(h * .06, 50 * U), d + w * .08, roofC, { lw, studs: det >= 2 ? Math.max(2, Math.round(w / (110 * U))) : 0 });
      if (det >= 1 && R() < .6) { const bw = w * (.25 + R() * .2); _w_block(ctx, pr, X - bw / 2 + (R() - .5) * w * .3, h + Math.min(h * .06, 50 * U), Z + d * .3, bw, bw * .6, bw, C('#E8DDF5'), { lw }); }
      return;
    }
    if (kind === 'house') {
      _w_block(ctx, pr, x0, 0, Z, w, h, d, col, {
        lw, front: (c, fw, fh, l) => {
          const dw = fw * .22; arch(c, fw * .5 - dw / 2, fh * .45, dw, fh * .55); c.fillStyle = C('#AD5A30'); c.fill(); c.lineWidth = l; c.strokeStyle = INK; c.stroke();
          for (const wx of [.21, .79]) { circle(c, fw * wx, fh * .42, Math.min(fw * .09, fh * .14)); c.fillStyle = winC; c.fill(); c.lineWidth = l * .8; c.strokeStyle = INK; c.stroke(); }
          crackFn(c, fw, fh, l);
        }
      });
      // gable roof prism
      const rh = w * .42, ov = w * .06, P = (x, y, z) => pr(x, y, z);
      const f0 = P(x0 - ov, h, Z - ov), f1 = P(x0 + w + ov, h, Z - ov), f2 = P(X, h + rh, Z - ov), b0 = P(x0 - ov, h, Z + d + ov), b1 = P(x0 + w + ov, h, Z + d + ov), b2 = P(X, h + rh, Z + d + ov);
      const l2 = lw * Math.pow(f0[2], .45);
      ctx.lineJoin = 'round'; ctx.lineWidth = l2; ctx.strokeStyle = INK;
      const poly = (pts, fill) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
      poly([f0, f2, b2, b0], darken(roofC, .08)); poly([f1, f2, b2, b1], roofC); poly([f0, f1, f2], lighten(col, .05));
      return;
    }
    // shop / portal: body + sign plate + details
    const plateC = C(o.plate || '#5C2AAD'), sign = o.sign;
    const front = (c, fw, fh, l) => {
      // base trim
      c.fillStyle = darken(col, .18); c.fillRect(0, fh * .9, fw, fh * .1);
      if (kind === 'portal') {
        const aw = fw * .5, ah = fh * .66, ax = fw * .5 - aw / 2, ay = fh * .9 - ah;
        c.save(); c.beginPath(); c.moveTo(ax, ay + ah); c.lineTo(ax, ay + aw / 2); c.arc(fw / 2, ay + aw / 2, aw / 2, Math.PI, 0); c.lineTo(ax + aw, ay + ah); c.closePath();
        c.fillStyle = C(darken(col, .3)); c.fill(); c.clip();
        const open = clamp(o.door ?? 1);
        if (open > 0) _w_swirl(c, fw / 2, ay + ah * .55, aw * .62, ah * .6, t + seed, o.swirl || '#419DCF');
        if (open < 1) {
          const pw = aw / 2 * (1 - open);
          for (const sd of [0, 1]) { const px = sd ? ax + aw - pw : ax; c.fillStyle = C(lighten(col, .12)); c.fillRect(px, ay, pw, ah); c.lineWidth = l * .8; c.strokeStyle = INK; c.strokeRect(px, ay, pw, ah); c.fillStyle = rgba(INK, .5); c.fillRect(sd ? px + pw * .1 : px + pw * .82, ay + ah * .55, pw * .08, ah * .1); }
        }
        c.restore();
        c.beginPath(); c.moveTo(ax, ay + ah); c.lineTo(ax, ay + aw / 2); c.arc(fw / 2, ay + aw / 2, aw / 2, Math.PI, 0); c.lineTo(ax + aw, ay + ah);
        c.lineWidth = l * 2.6; c.strokeStyle = INK; c.stroke(); c.lineWidth = l * 1.2; c.strokeStyle = C(lighten(col, .35)); c.stroke();
        c.beginPath(); c.moveTo(ax - l * 3, ay + ah); c.lineTo(ax - l * 3, ay + aw / 2); c.arc(fw / 2, ay + aw / 2, aw / 2 + l * 3, Math.PI, 0); c.lineTo(ax + aw + l * 3, ay + ah); _w_dash(c, l * .5, _w_thread(col), l * 2.4);
        if (lit > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.lineWidth = l * 3; c.strokeStyle = rgba(o.swirl || '#419DCF', .35 * lit); c.stroke(); c.restore(); }
        // checker pillars
        // spool pillars either side of the arch
        for (const px of [fw * .06, fw * .84]) {
          const pw = fw * .1, top = fh * .24, bot = fh * .9, fl = fh * .045;
          c.fillStyle = C(lighten(col, .3)); c.fillRect(px + pw * .12, top, pw * .76, bot - top);
          c.beginPath(); for (let j = 1; j < 9; j++) { const y = top + (bot - top) * j / 9; c.moveTo(px + pw * .12, y); c.lineTo(px + pw * .88, y); } c.lineWidth = l * .45; c.strokeStyle = C(darken(col, .12)); c.stroke();
          c.lineWidth = l * .8; c.strokeStyle = INK; c.strokeRect(px + pw * .12, top, pw * .76, bot - top);
          for (const y of [top - fl, bot - fl]) { rrect(c, px - pw * .08, y, pw * 1.16, fl * 2, fl * .6); c.fillStyle = C(_w_WOOD); c.fill(); c.stroke(); }
        }
        if (o.icon && det >= 2) _w_icon(c, o.icon, fw * .5, ay - fh * .1, Math.min(fw * .16, fh * .14), l * .9);
      } else {
        // shop: big window, door, awning
        const wy = fh * .42;
        c.beginPath(); c.roundRect(fw * .08, wy, fw * .44, fh * .4, [fw * .12, fw * .12, 4 * U, 4 * U]); c.fillStyle = winC; c.fill(); c.lineWidth = l; c.strokeStyle = INK; c.stroke();
        if (lit <= 0) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(fw * .14, wy + fh * .08, fw * .05, fh * .26); }
        else { c.fillStyle = rgba('#CFB14D', .35 * lit); c.fill(); }
        const dx = fw * .6, dw = fw * .3, open = clamp(o.door ?? 0);
        c.fillStyle = C(darken(col, .45)); c.fillRect(dx, wy - fh * .02, dw, fh * .5);
        if (open > 0) { c.fillStyle = rgba('#CFB06C', .7 * open); c.fillRect(dx, wy - fh * .02, dw, fh * .5); }
        panel(c, dx, wy - fh * .02, dw * (1 - open * .85), fh * .5, C('#5390C5'), { lw: l, r: 4 * U, flat: true });
        c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(dx + dw * .2 * (1 - open * .85), wy + fh * .04, dw * .5 * (1 - open * .85), fh * .14);
        c.lineWidth = l; c.strokeStyle = INK; c.strokeRect(dx, wy - fh * .02, dw, fh * .5);
        // scalloped awning
        const aw = o.awn || ['#CF1C6E', '#FFFFFF'], ay = fh * .27, ah = fh * .1, n = 8;
        for (let i = 0; i < n; i++) { c.fillStyle = C(aw[i % 2]); c.fillRect(i * fw / n, ay, fw / n, ah); c.beginPath(); c.arc((i + .5) * fw / n, ay + ah, fw / n / 2, 0, Math.PI); c.fill(); }
        c.beginPath(); c.moveTo(0, ay); c.lineTo(fw, ay); for (let i = n - 1; i >= 0; i--) { c.lineTo((i + 1) * fw / n, ay + ah); c.arc((i + .5) * fw / n, ay + ah, fw / n / 2, 0, Math.PI); } c.closePath();
        c.lineWidth = l; c.strokeStyle = INK; c.stroke();
        c.beginPath(); c.moveTo(fw * .02, ay + ah * .25); c.lineTo(fw * .98, ay + ah * .25); for (let i = 0; i < n; i++) { c.moveTo((i + .12) * fw / n, ay + ah); c.arc((i + .5) * fw / n, ay + ah, fw / n * .38, Math.PI, 0, true); } _w_dash(c, l * .45, C('#A35B73'), l * 1.8);
        if (o.icon && det >= 2) _w_icon(c, o.icon, fw * .3, wy + fh * .2, Math.min(fw * .18, fh * .2), l * .9);
      }
      crackFn(c, fw, fh, l);
    };
    _w_block(ctx, pr, x0, 0, Z, w, h, d, col, { lw, front, gloss: true });
    // roof slab
    _w_block(ctx, pr, x0 - w * .05, h, Z - w * .05, w * 1.1, h * .07, d + w * .1, roofC, { lw, studs: det >= 2 ? Math.max(3, Math.round(w / (95 * U))) : 0 });
    if (sign) {
      const sw = w * .92, sh = Math.min(h * .2, w * .26), sy = h * 1.07 + 8 * U;
      // posts
      if (det >= 1) for (const px of [-.3, .3]) _w_block(ctx, pr, X + px * sw - 8 * U, sy - 10 * U, Z + d * .25, 16 * U, 24 * U, 16 * U, C(_w_WOOD), { lw: lw * .8 });
      _w_block(ctx, pr, X - sw / 2, sy + 10 * U, Z + d * .2, sw, sh, 34 * U, plateC, {
        lw, stitch: false, front: (c, fw, fh, l) => {
          rrect(c, fw * .035, fh * .12, fw * .93, fh * .76, fh * .3); _w_dash(c, l * .55, _w_thread(plateC), l * 2.2);
          if (det >= 2) for (const sx of [.1, .9]) _w_pstar(c, fw * sx, fh * .5, fh * .26, l * .8);
          if (lit > 0) { c.save(); c.shadowColor = o.swirl || '#FFFFFF'; c.shadowBlur = 18 * U * lit; _w_label(c, sign, fw / 2, fh * .54, fw * .64, fh * .62, '#FFFFFF', 0); c.restore(); }
          _w_label(c, sign, fw / 2, fh * .54, fw * .64, fh * .62, '#FFFFFF', l * .9);
        }
      });
    }
  }
  // public building: x = front centre, y = ground line, w x h px, seed. o: as _w_building plus vp [vx, vy], d
  WORLDKIT.building = function (ctx, x, y, w, h, seed = 1, o = {}) {
    const vp = o.vp || [CX, _w_Y0];
    _w_building(ctx, _w_pr2(vp[0], vp[1], y), x, 0, w, h, o.d ?? w * .6, seed, o);
  };
  // WORLDKIT.TYPES: the lobby portal/shop presets (colours, icon, kind) by sign name
  WORLDKIT.TYPES = _w_BTYPES;

  // ---------- breakable / glitchable block wrapper ----------
  // draws a keyed block that can crack (o.break) and fly apart along deterministic arcs
  function _w_bblock(ctx, E, pr, key, x0, y0, z0, w, h, d, col, o = {}) {
    const [gx, gy] = _w_goff(E, key);
    const cc = _w_kc(E, col, key);
    const st = _w_brkState(E, key, o.brkOrder);
    if (st.fly <= 0) {
      const oo = Object.assign({}, o);
      if (st.crack > 0) { const f0 = o.front; oo.front = (c, fw, fh, l, s) => { if (f0) f0(c, fw, fh, l, s); _w_cracks(c, fw, fh, l, key, st.crack); }; }
      if (E.g > 0 && _w_h(key + 21, E.gstep) < E.g * .18) oo.front = (c, fw, fh) => _w_checker(c, fw, fh);
      _w_block(ctx, pr, x0 + gx, y0 + gy, z0, w, h, d, cc, oo);
      return;
    }
    _w_debris(ctx, pr, key, x0, y0, z0, w, h, d, cc, st.fly, o);
  }
  function _w_brkState(E, key, order) {
    const b = E.brk; if (b <= 0) return { crack: 0, fly: 0 };
    const th = .25 + .65 * (order ?? _w_h(key, 77));
    const crack = clamp((b - (th - .3)) / .3);
    let fly = 0;
    if (b >= th) fly = E.o.breakT0 !== undefined ? Math.max(0, E.t - E.o.breakT0 - (th - .25) * .9) : (b - th) * 2.2 + .001;
    return { crack, fly };
  }
  function _w_cracks(c, fw, fh, l, key, k) {
    const r = rng(key * 3.3 + 1); c.strokeStyle = INK; c.lineCap = 'round'; c.lineJoin = 'round';
    for (let m = 0; m < 2; m++) {
      let x = fw * (.25 + r() * .5), y = r() < .5 ? 0 : fh * r() * .4; c.beginPath(); c.moveTo(x, y);
      const n = 1 + Math.floor(k * 5);
      for (let i = 0; i < n; i++) { x += (r() - .5) * fw * .35; y += fh * (.08 + r() * .14); c.lineTo(x, y); }
      c.lineWidth = l * 1.1; c.stroke();
    }
  }
  function _w_checker(c, fw, fh) {
    const n = 4, cw = fw / n, m = Math.max(1, Math.round(fh / cw));
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { c.fillStyle = (i + j) % 2 ? '#FF2BD6' : '#141018'; c.fillRect(i * cw, j * fh / m, cw + .5, fh / m + .5); }
  }
  // chunks of a broken block on ballistic arcs; e = seconds since it broke
  function _w_debris(ctx, pr, key, x0, y0, z0, w, h, d, col, e, o = {}) {
    const nx = w > h * 1.6 ? 3 : 2, ny = h > w * 1.6 ? 3 : 2, cw = w / nx, ch = h / ny, g = 2600 * U;
    const fade = 1 - clamp((e - 1.1) / .5);
    if (fade <= 0) return;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const id = key * 17 + i * 5 + j * 3, r1 = _w_h(id, 1), r2 = _w_h(id, 2), r3 = _w_h(id, 3);
      const vx = ((i + .5) / nx - .5 + (r1 - .5) * .6) * 1400 * U, vy = (700 + r2 * 900) * U * (j ? 1.1 : .8), vz = -(r3 - .3) * 900 * U;
      const X = x0 + i * cw + vx * e, Y = y0 + j * ch + vy * e - g * e * e / 2, Z = z0 + vz * e;
      const rot = [e * (r1 - .5) * 9, e * (r2 + .5) * 6, e * (r3 - .5) * 8];
      _w_block(ctx, pr, X, Y, Math.max(z0 * .4, Z), cw * .92, ch * .92, Math.min(d, cw), col, { lw: o.lw, rot, alpha: fade, flat: true });
    }
    if (e < .3) { const p = pr(x0 + w / 2, y0 + h / 2, z0), r = Math.max(w, h) * p[2] * (.5 + e * 3); circle(ctx, p[0], p[1], r); ctx.lineWidth = 10 * U * (1 - e / .3); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke(); }
  }

  // ===================================================================================
  //  CROWDS
  // ===================================================================================
  const _w_SKIN = ['#F8DEC8', '#EFC6A7', '#DDA880', '#CD9469', '#A66C49', '#8A5638', '#FFD93D'];
  // candy palette: bright enough to read as a crowd, softer than the cast
  const _w_SHIRT = ['#CF415A', '#398ECF', '#CFAB4A', '#5BBB56', '#9074CF', '#CF7A40', '#38B5A4', '#CF64A2', '#FFF6E0', '#39469E', '#C84F44', '#61A4C5'];
  const _w_PANTS = ['#203692', '#39469E', '#5E3292', '#1D7984', '#442786', '#15246B', '#885237', '#AD3559'];
  const _w_PATCH = ['#F0DA6C', '#ED85AF', '#59B5EB', '#8ADB58', '#A481F0', '#FFF6E0'];
  const _w_HAIR = ['#2A1A14', '#5E260B', '#863A08', '#BB7A09', '#C8A22E', '#A91F09', '#1A1A2E', '#ED85AF', '#5977CF'];
  const _w_NAMES = ['Player_482', 'BlockyBoi', 'CoolKid_7', 'NoobMaster_21', 'StudSurfer', 'PixelPanda', 'ObbyKing_9', 'SkyJumper_3', 'BrickBuddy', 'LavaLeaper', 'Zoomer_88', 'CubeQueen', 'TycoonTim', 'Guest_1204', 'EggHunter_5', 'BaconBits_2', 'SpeedyMoss', 'HappyBlock', 'RainbowRex', 'JellyJump', 'TacoTornado', 'MegaMango', 'StarSprout', 'PipFan_101', 'WobbleBot', 'NinjaNugget', 'SnackAttack', 'BuildaBear_7', 'PetLover_33', 'DashDingo'];
  const _w_av = {};
  function _w_avatar(seed) {
    const k = seed | 0; if (_w_av[k]) return _w_av[k];
    const r = rng(k * 1.618 + 3);
    const sr = r(), a = { skin: _w_SKIN[sr < .2 ? 0 : sr < .42 ? 1 : sr < .58 ? 2 : sr < .72 ? 3 : sr < .83 ? 4 : sr < .9 ? 5 : 6], shirt: _w_SHIRT[Math.floor(r() * _w_SHIRT.length)], pants: _w_PANTS[Math.floor(r() * _w_PANTS.length)], hair: _w_HAIR[Math.floor(r() * _w_HAIR.length)], style: Math.floor(r() * 6), face: Math.floor(r() * 4), sleeve: r() < .5, stripe: r() < .25 ? _w_SHIRT[Math.floor(r() * _w_SHIRT.length)] : null, name: _w_NAMES[Math.floor(r() * _w_NAMES.length)], ph: r() * TAU, sp: .8 + r() * .5, hat: r() < .12 };
    if (r() < .3) a.name = a.name.replace(/_?\d+$/, '') + '_' + Math.floor(r() * 999);
    if (_w_h(k, 77) < .38) { a.patch = _w_PATCH[Math.floor(_w_h(k, 78) * _w_PATCH.length)]; if (a.patch === a.shirt) a.patch = '#F0DA6C'; }   // a small sewn patch on the shirt
    _w_av[k] = a; return a;
  }
  // pose of a mini avatar for a mood at time t (per-avatar phase and speed)
  function _w_avPose(A, mood, t, arms) {
    const ph = A.ph, w = t * A.sp * TAU, P = { bob: 0, aL: .08, aR: .08, legL: 0, legR: 0, jx: 0 };
    if (mood === 'idle') { P.bob = Math.abs(Math.sin(w * .5 + ph)) * .04; P.aL = .1 + Math.sin(w * .4 + ph) * .05; P.aR = .1 - Math.sin(w * .4 + ph) * .05; }
    else if (mood === 'cheer') { P.bob = Math.abs(Math.sin(w * 1.2 + ph)) * .12; P.aL = 2.6 + Math.sin(w * 1.6 + ph) * .35; P.aR = 2.6 + Math.sin(w * 1.6 + ph + 1.7) * .35; }
    else if (mood === 'jump') { const jp = (w * .55 + ph) % TAU; P.bob = Math.max(0, Math.sin(jp)) * .9; P.aL = P.aR = 2.4 + Math.sin(jp) * .4; P.legL = P.legR = Math.max(0, Math.sin(jp)) * .25; P.legR = -P.legL; }
    else if (mood === 'panic') { P.bob = Math.abs(Math.sin(w * 2.2 + ph)) * .1; P.aL = 2.7 + Math.sin(w * 3 + ph) * .5; P.aR = 2.7 + Math.sin(w * 3 + ph + 2) * .5; P.jx = Math.sin(w * 2.6 + ph) * .12; P.legL = Math.sin(w * 2.2 + ph) * .4; P.legR = -P.legL; }
    else if (mood === 'run') { const rp = w * 1.6 + ph; P.bob = Math.abs(Math.sin(rp)) * .12; P.legL = Math.sin(rp) * .7; P.legR = -P.legL; P.aL = -Math.sin(rp) * .9; P.aR = Math.sin(rp) * .9; }
    if (arms) { P.aL = arms[0]; P.aR = arms[1]; }
    return P;
  }
  // avatar list renderer. L: [{x, y, s, A, mood, arms, face, name}] back to front; nameplates go on top
  function _w_avBatch(ctx, L, t) {
    let i = 0;
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    while (i < L.length) {
      let j = i + 1; const y0 = L[i].y, tol = Math.max(2, L[i].s * .3);
      while (j < L.length && j - i < 60 && Math.abs(L[j].y - y0) < tol) j++;
      _w_avChunk(ctx, L, i, j, t);
      i = j;
    }
    // nameplates on top, grouped by font size
    const names = L.filter(a => a.name);
    if (names.length) {
      names.sort((a, b) => a.s - b.s);
      let cur = -1; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      for (const a of names) {
        const fs = Math.max(9, Math.round(a.s * .3));
        if (fs !== cur) { ctx.font = `700 ${fs}px "${UIF}"`; cur = fs; }
        const x = a.x + a.P.jx * a.s, y = a.y - a.P.bob * a.s - a.s * 3.0;
        ctx.fillStyle = 'rgba(20,14,24,.8)'; ctx.fillText(a.name, x + fs * .07, y + fs * .09);
        ctx.fillStyle = '#FFFFFF'; ctx.fillText(a.name, x, y);
      }
    }
    ctx.restore();
  }
  // rotated rect polygon (pivot at the top centre), expanded by e on every side
  function _w_rrA(ctx, px, py, w, h, ang, e) {
    const c = Math.cos(ang), s = Math.sin(ang), hw = w / 2 + e, x = px + e * s, y = py - e * c, hh = h + 2 * e;
    ctx.moveTo(x - hw * c, y - hw * s); ctx.lineTo(x + hw * c, y + hw * s);
    ctx.lineTo(x + hw * c - hh * s, y + hw * s + hh * c); ctx.lineTo(x - hw * c - hh * s, y - hw * s + hh * c); ctx.closePath();
  }
  // Avatars are drawn with fills only: each part is first filled in INK grown by the line width, then in its colour,
  // which gives the same outlines as strokes at a fraction of the cost on a CPU canvas (~20 fills per avatar).
  function _w_avChunk(ctx, L, i0, i1, t) {
    for (let n = i0; n < i1; n++) {
      const a = L[n], A = a.A, u = a.s, P = a.P || (a.P = _w_avPose(A, a.mood, t, a.arms));
      const X = a.x + P.jx * u, y = a.y - P.bob * u, e = Math.max(.7, Math.min(4 * U, u * .07));
      const legH = u * .82, tH = u * .92, tW = u * 1.02, aW = u * .44, aH = u * .9, hH = u * .9, hW = u * .98;
      const yT = y - legH - tH, yH = yT - hH * .96, big = u >= 22;
      // legs
      if (!P.legL && !P.legR) {
        ctx.fillStyle = INK; ctx.fillRect(X - tW / 2 - e, y - legH - e, tW + 2 * e, legH + 2 * e);
        ctx.fillStyle = A.pants; ctx.fillRect(X - tW / 2, y - legH, tW, legH);
        ctx.fillStyle = INK; ctx.fillRect(X - e * .5, y - legH * .85, e, legH * .85);
      } else {
        for (const [lx, la] of [[X - tW / 4, P.legL], [X + tW / 4, P.legR]]) { ctx.fillStyle = INK; ctx.beginPath(); _w_rrA(ctx, lx, y - legH, tW / 2, legH, la, e); ctx.fill(); ctx.fillStyle = A.pants; ctx.beginPath(); _w_rrA(ctx, lx, y - legH, tW / 2, legH, la, 0); ctx.fill(); }
      }
      // arms behind the torso
      const aL = -P.aL, aR = P.aR, pxL = X - (tW / 2 + aW * .36), pxR = X + (tW / 2 + aW * .36), py = yT + aW * .3;
      if (Math.abs(aL) < .16 && Math.abs(aR) < .16) {   // hanging arms: axis-aligned rects are the fast path
        const sx = aH * .45;
        ctx.fillStyle = INK; ctx.fillRect(pxL - aW / 2 - e + aL * -sx, py - e, aW + 2 * e, aH + 2 * e); ctx.fillRect(pxR - aW / 2 - e - aR * sx, py - e, aW + 2 * e, aH + 2 * e);
        ctx.fillStyle = A.sleeve ? A.shirt : A.skin; ctx.fillRect(pxL - aW / 2 + aL * -sx, py, aW, aH); ctx.fillRect(pxR - aW / 2 - aR * sx, py, aW, aH);
        if (A.sleeve && big) { ctx.fillStyle = INK; ctx.fillRect(pxL - aW / 2 + aL * -sx, py + aH * .77, aW, e); ctx.fillRect(pxR - aW / 2 - aR * sx, py + aH * .77, aW, e); ctx.fillStyle = A.skin; ctx.fillRect(pxL - aW / 2 + aL * -sx, py + aH * .8, aW, aH * .2); ctx.fillRect(pxR - aW / 2 - aR * sx, py + aH * .8, aW, aH * .2); }
      } else {
      ctx.fillStyle = INK; ctx.beginPath(); _w_rrA(ctx, pxL, py, aW, aH, aL, e); _w_rrA(ctx, pxR, py, aW, aH, aR, e); ctx.fill();
      ctx.fillStyle = A.sleeve ? A.shirt : A.skin; ctx.beginPath(); _w_rrA(ctx, pxL, py, aW, aH, aL, 0); _w_rrA(ctx, pxR, py, aW, aH, aR, 0); ctx.fill();
      if (A.sleeve && big) {
        const hand = (px, ang, k, h) => _w_rrA(ctx, px - Math.sin(ang) * aH * k, py + Math.cos(ang) * aH * k, aW, h, ang, 0);
        ctx.fillStyle = INK; ctx.beginPath(); hand(pxL, aL, .77, e); hand(pxR, aR, .77, e); ctx.fill();
        ctx.fillStyle = A.skin; ctx.beginPath(); hand(pxL, aL, .8, aH * .2); hand(pxR, aR, .8, aH * .2); ctx.fill();
      }
      }
      // torso
      ctx.fillStyle = INK; ctx.fillRect(X - tW / 2 - e, yT - e, tW + 2 * e, tH + 2 * e);
      ctx.fillStyle = A.shirt; ctx.fillRect(X - tW / 2, yT, tW, tH);
      if (A.stripe && big) { ctx.fillStyle = A.stripe; ctx.fillRect(X - tW / 2, yT + tH * .38, tW, tH * .2); }
      if (A.patch && big) { const ps = tW * .28, px = X + tW * .06, py = yT + tH * .2, g = e * .6; ctx.fillStyle = INK; ctx.fillRect(px - g, py - g, ps + 2 * g, ps + 2 * g); ctx.fillStyle = A.patch; ctx.fillRect(px, py, ps, ps); }
      // head
      ctx.fillStyle = INK;
      if (big) { ctx.beginPath(); ctx.roundRect(X - hW / 2 - e, yH - e, hW + 2 * e, hH + 2 * e, hW * .2 + e); ctx.fill(); ctx.fillStyle = A.skin; ctx.beginPath(); ctx.roundRect(X - hW / 2, yH, hW, hH, hW * .2); ctx.fill(); }
      else { ctx.fillRect(X - hW / 2 - e, yH - e, hW + 2 * e, hH + 2 * e); ctx.fillStyle = A.skin; ctx.fillRect(X - hW / 2, yH, hW, hH); }
      // hair (rect styles use fillRect, the rest a path), INK first
      const st = A.style;
      for (let pass = 0; pass < 2; pass++) {
        const g = pass ? 0 : e; ctx.fillStyle = pass ? A.hair : INK;
        if (st === 0) ctx.fillRect(X - hW * .55 - g, yH - hH * .1 - g, hW * 1.1 + 2 * g, hH * .36 + 2 * g);
        else if (st === 1) { ctx.fillRect(X - hW * .56 - g, yH - hH * .12 - g, hW * 1.12 + 2 * g, hH * .32 + 2 * g); ctx.fillRect(X - hW * .56 - g, yH, hW * .2 + 2 * g, hH * .75 + g); ctx.fillRect(X + hW * .36 - g, yH, hW * .2 + 2 * g, hH * .75 + g); }
        else if (st === 2) { ctx.beginPath(); ctx.moveTo(X - hW * .55 - g, yH + hH * .25 + g); for (let k = 0; k <= 5; k++) ctx.lineTo(X - hW * .55 + k * hW * .22 + (k === 0 ? -g : k === 5 ? g : 0), yH + (k % 2 ? -hH * .3 : -hH * .02) - g); ctx.lineTo(X + hW * .55 + g, yH + hH * .25 + g); ctx.fill(); }
        else if (st === 3) { ctx.beginPath(); ctx.ellipse(X, yH + hH * .12, hW * .7 + g, hH * .45 + g, 0, Math.PI, 0); ctx.fill(); }
        else if (st === 4) { ctx.fillRect(X - hW * .55 - g, yH - hH * .08 - g, hW * 1.1 + 2 * g, hH * .3 + 2 * g); ctx.beginPath(); ctx.arc(X, yH - hH * .14, hW * .2 + g, 0, TAU); ctx.fill(); }
        else ctx.fillRect(X - hW * .52 - g, yH - hH * .06 - g, hW * 1.04 + 2 * g, hH * .2 + 2 * g);
        if (A.hat && big) { ctx.fillStyle = pass ? A.shirt : INK; ctx.fillRect(X - hW * .52 - g, yH - hH * .22 - g, hW * 1.04 + 2 * g, hH * .28 + 2 * g); ctx.fillRect(X - hW * .1, yH - hH * .04 - g, hW * .75 + g, hH * .1 + 2 * g); }
      }
      // face
      if (u >= 7) {
        const ey = yH + hH * .52, ex = hW * .2, er = Math.max(.7, hW * .075), my = yH + hH * .76, mw = hW * .2, mood = a.mood;
        ctx.fillStyle = INK;
        if (!big) { ctx.fillRect(X - ex - er, ey - er * 1.3, er * 2, er * 2.6); ctx.fillRect(X + ex - er, ey - er * 1.3, er * 2, er * 2.6); }
        else { ctx.beginPath(); ctx.ellipse(X - ex, ey, er, er * 1.45, 0, 0, TAU); ctx.moveTo(X + ex + er, ey); ctx.ellipse(X + ex, ey, er, er * 1.45, 0, 0, TAU); ctx.fill(); }
        if (mood === 'panic' || a.face === 'shock') { ctx.fillStyle = '#4A051F'; if (big) { ctx.beginPath(); ctx.ellipse(X, my + hH * .02, mw * .55, mw * .7, 0, 0, TAU); ctx.fill(); } else ctx.fillRect(X - mw * .5, my - mw * .5, mw, mw * 1.2); }
        else if (mood === 'cheer' || mood === 'jump' || A.face === 0 || a.face === 'grin') {
          ctx.fillStyle = '#4A051F';
          if (big) { ctx.beginPath(); ctx.moveTo(X - mw, my - hH * .04); ctx.arc(X, my - hH * .04, mw, 0, Math.PI); ctx.fill(); if (u > 30) { ctx.fillStyle = '#C82C4E'; ctx.beginPath(); ctx.arc(X, my + mw * .6, mw * .42, Math.PI, 0); ctx.fill(); } }
          else ctx.fillRect(X - mw, my - hH * .05, mw * 2, mw * .8);
        } else { ctx.fillStyle = INK; if (big) { ctx.beginPath(); ctx.arc(X, my - hH * .1, mw, .35, Math.PI - .35); ctx.arc(X, my - hH * .1 - e * .5, mw - e, Math.PI - .4, .4, true); ctx.fill(); } else ctx.fillRect(X - mw * .8, my - e * .3, mw * 1.6, Math.max(.8, e * .7)); }
      }
    }
  }
  // CROWD.avatar(ctx, x, y, s, seed, o): one seeded mini avatar, feet at (x, y), s = head width. o: { mood, t, nameplate, arms, face, lw }
  CROWD.avatar = function (ctx, x, y, s, seed = 1, o = {}) { const A = _w_avatar(seed); _w_avBatch(ctx, [{ x, y, s, A, mood: o.mood || 'idle', arms: o.arms, face: o.face, name: o.nameplate ? (typeof o.nameplate === 'string' ? o.nameplate : A.name) : null }], o.t || 0); };
  // CROWD.name(seed): the seeded username shown on that avatar's nameplate
  CROWD.name = seed => _w_avatar(seed).name;
  // crowd layout: jittered grid, back to front
  function _w_crowdList(o) {
    const n = o.n ?? 60, x0 = o.x0, x1 = o.x1, y0 = o.y0, y1 = o.y1, seed = o.seed ?? 1;
    const ar = Math.max(.05, (y1 - y0) / Math.max(1, x1 - x0));
    const rows = Math.max(1, Math.round(Math.sqrt(n * ar * 3))), cols = Math.ceil(n / rows), out = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c; if (i >= n) break;
      const id = seed * 1000 + i;
      const v = rows === 1 ? .5 : (r + .5 + (_w_h(id, 1) - .5) * .7) / rows, u = (c + .5 + (r % 2) * .5 + (_w_h(id, 2) - .5) * .8) / (cols + .5);
      out.push({ u: clamp(u), v: clamp(v), id });
    }
    out.sort((a, b) => a.v - b.v);
    return out;
  }
  // CROWD.draw(ctx, cam, t, o): procedural crowd. o: { x0, x1, y0 (back row feet), y1 (front row feet), n, seed, mood 'idle'|'cheer'|'jump'|'panic'|'run',
  //   dir (-1|1 run direction), speed, p (parallax depth, default 1), nameplates (bool or 0..1 fraction), scale (front-row head = scale*S0, default .45), back (.55 back-row size) }
  CROWD.draw = function (ctx, cam, t, o = {}) {
    const p = o.p ?? 1, sc = (o.scale ?? .45) * S0, back = o.back ?? .55, list = _w_crowdList(o), dir = o.dir ?? 1, span = o.x1 - o.x0;
    ctx.save(); applyCam(ctx, cam, p);
    const L = [];
    for (const a of list) {
      const k = lerp(back, 1, a.v), s = sc * k;
      let x = lerp(o.x0, o.x1, a.u);
      if (o.mood === 'run') x = o.x0 + (((x - o.x0 + dir * (o.speed ?? 260 * U) * k * t) % span) + span) % span;
      const y = lerp(o.y0, o.y1, a.v), A = _w_avatar(a.id);
      const np = o.nameplates === true || (o.nameplates > 0 && _w_h(a.id, 9) < o.nameplates);
      L.push({ x, y, s, A, mood: o.mood || 'idle', name: np && s > 14 ? A.name : null });
    }
    _w_avBatch(ctx, L, t);
    ctx.restore();
  };
  // crowd standing on the world ground between X0..X1 and depths Z0 (front) .. Z1 (back): used by the sets
  function _w_crowd3(ctx, E, o) {
    const V = E.V, list = _w_crowdList({ n: o.n, x0: 0, x1: 1, y0: 0, y1: 1, seed: o.seed ?? 7 }), base = (o.scale ?? .55) * S0;
    const L = [];
    for (const a of list) {
      const Z = lerp(o.Z1, o.Z0, a.v), X = lerp(o.X0, o.X1, a.u), p = _w_P(V, X, o.y || 0, Z);
      if (p[0] < -100 * U || p[0] > W + 100 * U) continue;
      const s = base * p[2];
      if (s < 2) continue;
      const A = _w_avatar(a.id);
      L.push({ x: p[0], y: p[1], s, A, mood: o.mood || 'idle', name: o.nameplates && s > 16 && _w_h(a.id, 9) < (o.nameplates === true ? 1 : o.nameplates) ? A.name : null });
    }
    _w_avBatch(ctx, L, E.t);
  }
  // CROWD.world(ctx, cam, t, {X0, X1, Z0, Z1, n, seed, mood, scale, nameplates, y}): crowd standing on the world ground plane (true perspective)
  CROWD.world = (ctx, cam, t, o) => { const E = _w_env(ctx, cam, t, {}); ctx.save(); SCREEN(ctx); _w_crowd3(ctx, E, o); ctx.restore(); };

  // ===================================================================================
  //  SETS
  // ===================================================================================
  const _w_spots = (y = FLOOR, extra = {}) => Object.assign({ c: [CX, y], l: [CX - 290 * U, y], r: [CX + 290 * U, y], ll: [CX - 560 * U, y], rr: [CX + 560 * U, y] }, extra);

  // ---------- patchPark: the hub lobby ----------
  // SETS.patchPark(ctx, cam, t, o)  o: { time, seed, sky(ctx,cam,t), break 0..1, breakT0, glitch 0..1, doors 0..1 | {NAME: k}, spawn 0..1 (beam),
  //   crowd (n | {n, mood, nameplates}), portals [names], fg (default true) }
  //   spots: c (on the spawn pad), spawn, l, r, ll, rr, front
  SETS.patchPark = function (ctx, cam, t, o = {}) {
    const E = _w_env(ctx, cam, t, o), T = E.T, pr = E.pr, ZF = _w_ZF, lit = T.lights;
    o = E.o;
    _w_sky(ctx, E);
    // ground: mint felt baseplate sewn from patches + a lilac felt plaza with a scalloped, stitched rim
    ctx.save(); SCREEN(ctx);
    _w_felt(ctx, E, E.c(_w_MINT), { alt: E.c('#5AB842'), thread: E.c('#E6FFD6') });
    const PZ = ZF * 1.55, PRX = 1750 * U, PRZ = 1150 * U, lil = E.c('#FFC67E');   // warm sandstone plaza: complements the blue hero
    const scal = (k, n = 96) => { ctx.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * TAU, rr = 1 + .018 * Math.abs(Math.sin(i / 2 * Math.PI)), q = pr(CX + Math.cos(a) * (PRX + k) * rr, 0, PZ + Math.sin(a) * (PRZ + k) * rr); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.closePath(); };
    scal(70 * U); ctx.fillStyle = E.c('#E9853C'); ctx.fill(); ctx.lineWidth = 3 * U * cam.z; ctx.strokeStyle = rgba(INK, .4); ctx.stroke();
    _w_ring(ctx, pr, CX, 0, PZ, PRX, PRZ, 72);
    { const a = pr(CX, 0, PZ + PRZ), b = pr(CX, 0, ZF * .5); const g = ctx.createLinearGradient(0, a[1], 0, b[1]); g.addColorStop(0, mixc(lil, T.haze, .1)); g.addColorStop(1, lighten(lil, .07)); ctx.fillStyle = g; }
    ctx.fill(); ctx.lineWidth = 2.4 * U * cam.z; ctx.strokeStyle = rgba(INK, .3); ctx.stroke();
    _w_ring(ctx, pr, CX, 0, PZ, PRX + 36 * U, PRZ + 36 * U, 96); _w_dash(ctx, 3.4 * U * cam.z, E.c('#FFFFFF'), 16 * U * cam.z);
    // quilted plaza: stitched rings + radial seams
    ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, p0 = pr(CX + Math.cos(a) * PRX * .35, 0, PZ + Math.sin(a) * PRZ * .35), p1 = pr(CX + Math.cos(a) * PRX, 0, PZ + Math.sin(a) * PRZ); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); }
    for (const k of [.35, .62]) { _w_ring(ctx, pr, CX, 0, PZ, PRX * k, PRZ * k, 48, false); }
    ctx.lineWidth = 3 * U * cam.z; ctx.strokeStyle = rgba(darken(lil, .2), .35); ctx.stroke();
    _w_ring(ctx, pr, CX, 0, PZ, PRX * .85, PRZ * .85, 56); _w_dash(ctx, 2.6 * U * cam.z, rgba('#FFFFFF', .8), 16 * U * cam.z);
    // gold thread ring around the spawn button
    _w_ring(ctx, pr, CX, 1, ZF * 1.05, 620 * U, 470 * U, 56); ctx.lineWidth = 26 * U * cam.z; ctx.strokeStyle = rgba('#CFAF51', .22 + .12 * lit); ctx.stroke(); _w_dash(ctx, 7 * U * cam.z, '#CAA231', 22 * U * cam.z);
    ctx.restore();

    const names = o.portals || ['PET HATCH', 'SHOP', 'OBBY', 'BUILD!', 'PIZZA', 'ARCADE', 'CAFE', 'QUEST'];
    const order = [0, -1, 1, -2, 2, -3, 3, -4];
    const doorsOf = nm => typeof o.doors === 'object' ? (o.doors[nm] ?? 1) : (o.doors ?? 1);
    // portals around the far edge of the plaza
    names.forEach((nm, i) => {
      const slot = order[i] ?? i, tp = _w_BTYPES[nm] || _w_BTYPES.SHOP;
      const X = CX + slot * 860 * U + (slot ? Math.sign(slot) * 60 * U : 0), Z = ZF * 2.55 - Math.abs(slot) * 90 * U + (slot === 0 ? 120 * U : 0);
      const w = 680 * U, h = (tp.kind === 'portal' ? 800 : 680) * U, d = 520 * U, key = 100 + i;
      _w_add(E, Z + d / 2, c => {
        const st = _w_brkState(E, key);
        const [gx] = _w_goff(E, key);
        _w_shadow(c, pr, X, Z + d / 2, w * .62, d * .7, .12);
        if (st.fly > 0) { _w_debris(c, pr, key, X - w / 2, 0, Z, w, h, d, _w_kc(E, tp.col, key), st.fly); return; }
        _w_building(c, pr, X + gx, Z, w, h, d, i + 1, { kind: tp.kind, col: _w_kc(E, tp.col, key), roof: tp.roof, awn: tp.awn, icon: tp.icon, plate: tp.plate, swirl: tp.swirl, sign: nm, lit, t, door: doorsOf(nm), c: E.c, brk: st.crack });
      });
    });
    // truss towers + lamps between portals
    for (let s = -4; s <= 4; s++) {
      const X = CX + (s + .5) * 860 * U, Z = ZF * 2.6 - Math.abs(s + .5) * 90 * U;
      if (s % 2 === 0) {
        const th = E.c(_w_CANDY[(s + 8) % 5]), sh = 1500 * U, Xn = CX + (s + 2.5) * 860 * U, Zn = ZF * 2.6 - Math.abs(s + 2.5) * 90 * U;
        _w_add(E, Z + 100 * U, c => {
          _w_spool(c, pr, X, Z + 60 * U, 80 * U, 0, sh, th, { top: s === 0 ? (cc, p, k) => { const tp = pr(X, sh + 300 * U, Z + 60 * U); cc.beginPath(); cc.moveTo(p[0], p[1]); cc.lineTo(tp[0], tp[1]); cc.lineWidth = 9 * U * k; cc.strokeStyle = INK; cc.stroke(); cc.lineWidth = 5 * U * k; cc.strokeStyle = '#EEF0F8'; cc.stroke(); _w_pstar(cc, tp[0], tp[1] - 20 * U * k, 90 * U * k, 5 * U * Math.pow(k, .45), { back: '#ED85AF' }); } : (cc, p, k) => { const yb = pr(X, sh + 70 * U, Z + 60 * U); _w_button2(cc, yb[0], yb[1], 60 * U * k, E.c(_w_CANDY[(s + 10) % 5]), 4 * U * Math.pow(k, .45)); } });
          if (s < 4) _w_bunting(c, pr, [X, sh - 40 * U, Z + 60 * U], [Xn, sh - 40 * U, Zn + 60 * U], 7, { sag: 130 * U, size: 90 * U, seed: s + 4, t });
        });
      } else _w_add(E, Z, c => _w_lamp(c, pr, X, Z - 80 * U, 420 * U, lit));
    }
    // back: trees, skyline, floating islands
    const seed = E.seed;
    for (const band of [{ Z: ZF * 3.3, sp: 520 * U, s: 300 * U }, { Z: ZF * 4.4, sp: 640 * U, s: 360 * U }]) {
      const [xa, xb] = _w_xr(E.V, band.Z, .1);
      for (let k = Math.floor(xa / band.sp); k <= xb / band.sp; k++) {
        const X = k * band.sp + _w_h(k, band.Z) * band.sp * .5, Z = band.Z + _w_h(k, 5) * 300 * U, kind = _w_h(k, 6) < .12 ? 'palm' : _w_h(k, 6) < .68 ? 'ball' : 'block';
        _w_add(E, Z, c => _w_tree(c, pr, X, Z, band.s * (.8 + _w_h(k, 7) * .5), k, { kind, c: E.c, t }));
      }
    }
    // skyline (hazy pastel towers)
    if (o.skyline !== false) { const Z0 = ZF * 7, [xa, xb] = _w_xr(E.V, Z0, .15), sp = 900 * U;
      for (let k = Math.floor(xa / sp); k <= xb / sp; k++) {
        const X = k * sp + _w_h(k, 41) * 300 * U, Z = Z0 + _w_h(k, 42) * ZF * 2, hh = (900 + _w_h(k, 43) * 2600) * U * (_w_LONG ? 1 : 1.6), ww = (500 + _w_h(k, 44) * 400) * U;
        const pal = ['#ED85AF', '#59B5EB', '#A481F0', '#5CDBCC', '#F0DA6C', '#8ADB58'], hk = T.hk + .12, col = pal[Math.abs(k) % pal.length];
        if (_w_h(k, 45) < .45) _w_add(E, Z, c => _w_spool(c, pr, X, Z, ww * .42, 0, hh * .8, mixc(E.c(col), T.haze, hk), { wood: mixc(E.c(_w_WOOD), T.haze, hk), lw: 3.4 * U, n: 16 }));
        else _w_add(E, Z, c => _w_building(c, pr, X, Z, ww, hh, ww * .7, k, { kind: 'tower', col, haze: hk, hazeCol: T.haze, detail: 1, lit: lit * .8, c: E.c, lw: 3.4 * U }));
      } }
    // floating islands high in the sky
    for (let k = _w_LONG ? -3 : -6; k <= (_w_LONG ? 3 : 6); k++) {
      if (_w_h(k, seed + 50) > .55) continue;
      const Z = ZF * (5 + _w_h(k, 51) * 4), X = CX + k * (_w_LONG ? 1400 : 700) * U * (Z / ZF) * .5, Y = (1300 + _w_h(k, 52) * (_w_LONG ? 2200 : 4200)) * U * (Z / ZF) * .35 + Math.sin(t * .6 + k) * 30 * U;
      _w_add(E, Z, c => _w_island(c, pr, X, Y, Z, (500 + _w_h(k, 53) * 400) * U, k + 9, { c: x => mixc(E.c(x), T.haze, .28), t }));
    }
    // front plaza props: planters
    for (const sd of [-1, 1]) {
      const X = CX + sd * 1150 * U, Z = ZF * 1.6, key = 300 + sd;
      _w_add(E, Z, c => { _w_shadow(c, pr, X, Z + 80 * U, 200 * U, 140 * U); _w_bblock(c, E, pr, key, X - 160 * U, 0, Z, 320 * U, 110 * U, 160 * U, '#A481F0', { studs: 4 }); if (_w_brkState(E, key).fly <= 0) _w_tree(c, pr, X, Z + 80 * U, 230 * U, 4 + sd, { kind: 'ball', c: E.c, t, base: 110 * U }); });
    }
    // spawn pad
    const padW = 320 * U, padH = 40 * U;
    _w_add(E, ZF * 1.0 + 10 * U, c => _w_pad(c, pr, CX, ZF, padW, { h: padH, t, glow: o.spawn ?? 0, ring: E.c('#CF7B94'), top: E.c('#FFF6E0'), col: E.c('#C2A77C') }));
    // crowd
    if (o.crowd) { const co = typeof o.crowd === 'number' ? { n: o.crowd } : o.crowd; _w_add(E, ZF * 1.9, c => _w_crowd3(c, E, Object.assign({ X0: CX - 1500 * U, X1: CX + 1500 * U, Z0: ZF * 1.35, Z1: ZF * 2.25, mood: 'cheer', scale: .5 }, co))); }
    // foreground blocks / trees
    if (o.fg !== false) {
      _w_addFg(E, ZF / 1.5, c => { const p = (X, Y, Z) => _w_P(E.V, X, Y, Z), ex = _w_edgeX(E.V, 1.55, -1, 40 * U); _w_bblock(c, E, p, 401, ex - 300 * U, 0, ZF / 1.55, 300 * U, 150 * U, 130 * U, '#ED85AF', { studs: 4, gloss: true }); _w_bblock(c, E, p, 402, ex - 330 * U, 150 * U, ZF / 1.55 + 10 * U, 200 * U, 110 * U, 110 * U, '#F0DA6C', { studs: 3, gloss: true }); });
      _w_addFg(E, ZF / 1.6, c => { const p = (X, Y, Z) => _w_P(E.V, X, Y, Z); const ex = _w_edgeX(E.V, 1.6, 1, 40 * U); _w_bblock(c, E, p, 404, ex + 120 * U, 130 * U, ZF / 1.6 + 10 * U, 180 * U, 110 * U, 110 * U, '#8ADB58', { studs: 3, gloss: true }); _w_bblock(c, E, p, 403, ex, 0, ZF / 1.6, 280 * U, 130 * U, 130 * U, '#59B5EB', { studs: 4, gloss: true }); });
    }
    return _w_finish(E, _w_spots(FLOOR, { c: [CX, FLOOR - padH], spawn: [CX, FLOOR - padH], front: [CX, FLOOR + 60 * U] }));
  };

  // ---------- shared game props ----------
  // checkpoint: a safety-pin flagpole on a button pad with a sewn fabric flag. pole at (X, Y, Z), height h.
  //   o: { pad (false = no button pad), padCol, check (false = gold Patch star instead of the check mark) }
  function _w_flag(ctx, pr, X, Y, Z, h, col, t, o = {}) {
    if (o.pad !== false) {
      const pc = o.padCol || '#8ADB58', k0 = pr(X, Y, Z)[2];
      _w_ring(ctx, pr, X, Y + 2, Z, 110 * U, 110 * U, 28); ctx.fillStyle = pc; ctx.fill(); ctx.lineWidth = 3.4 * U * Math.pow(k0, .45); ctx.strokeStyle = INK; ctx.stroke();
      _w_ring(ctx, pr, X, Y + 3, Z, 82 * U, 82 * U, 24); _w_dash(ctx, Math.max(1, 2.4 * U * k0), _w_thread(pc), Math.max(3, 10 * U * k0));
    }
    const p0 = pr(X, Y, Z), p = pr(X, Y + h, Z), k = p[2], lw = 3.6 * U * Math.pow(k, .45), gap = 26 * U * k;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // safety pin: straight pin (the pole), a coil at the bottom, a second wire up to the clasp
    const coilY = p0[1] - 30 * U * k, wire = (w0, w1) => { ctx.lineWidth = w0; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = w1; ctx.strokeStyle = '#EEF0F8'; ctx.stroke(); };
    ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p[0], p[1] + 10 * U * k); ctx.moveTo(p0[0] + gap, coilY); ctx.lineTo(p[0] + gap, p[1] + 14 * U * k);
    wire(11 * U * k + lw, 7 * U * k);
    ctx.beginPath(); ctx.arc(p0[0] + gap / 2, coilY, gap * .62, 0, TAU); wire(9 * U * k + lw, 5 * U * k);
    rrect(ctx, p[0] - 10 * U * k, p[1] - 8 * U * k, gap + 22 * U * k, 34 * U * k, 10 * U * k); ctx.fillStyle = _w_GOLD; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
    // fabric flag
    const fx = p[0] + gap + 10 * U * k, fy = p[1] + 26 * U * k, fw = 150 * U * k, fh = 100 * U * k;
    const edge = (m, rev) => { const out = []; for (let i = 0; i <= 8; i++) { const u = i / 8; out.push([fx + m + (fw - 2 * m) * u, Math.sin(t * 6 - u * 4) * fh * .12 * u]); } return rev ? out.reverse() : out; };
    const path = m => { ctx.beginPath(); for (const [x, dy] of edge(m)) ctx.lineTo(x, fy + m + dy + fh * .02); for (const [x, dy] of edge(m, true)) ctx.lineTo(x, fy + fh - m + dy - fh * .1 * ((x - fx) / fw)); ctx.closePath(); };
    path(0); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
    if (fh > 22) { path(fh * .12); _w_dash(ctx, Math.max(.8, lw * .45), _w_thread(col), Math.max(2, fh * .08)); }
    const cx = fx + fw * .48, cy = fy + fh * .45 + Math.sin(t * 6 - 1.9) * fh * .06, pr2 = fh * .27;
    if (o.check !== false) {
      circle(ctx, cx, cy, pr2); ctx.fillStyle = _w_CREAM; ctx.fill(); ctx.lineWidth = lw * .8; ctx.strokeStyle = INK; ctx.stroke();
      if (pr2 > 6) { circle(ctx, cx, cy, pr2 * .78); _w_dash(ctx, Math.max(.7, lw * .35), '#AD7F40', Math.max(2, pr2 * .2)); }
      ctx.beginPath(); ctx.moveTo(cx - pr2 * .45, cy); ctx.lineTo(cx - pr2 * .1, cy + pr2 * .35); ctx.lineTo(cx + pr2 * .48, cy - pr2 * .38); ctx.lineWidth = lw * 1.3; ctx.strokeStyle = '#409074'; ctx.stroke();
    } else _w_pstar(ctx, cx, cy, pr2 * 1.15, lw * .8);
    ctx.restore();
  }
  // red neon kill brick
  function _w_kill(ctx, E, pr, key, x0, y0, z0, w, h, d) {
    const pulse = .6 + .4 * Math.sin(E.t * 7 + key);
    const a = pr(x0 - 30 * U, y0 + h / 2, z0 + d / 2), b = pr(x0 + w + 30 * U, y0 + h / 2, z0 + d / 2), k = a[2];
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, a[1] - 80 * U * k, 0, a[1] + 80 * U * k); g.addColorStop(0, 'rgba(255,40,60,0)'); g.addColorStop(.5, rgba('#CF0618', .32 * pulse)); g.addColorStop(1, 'rgba(255,40,60,0)');
    ctx.fillStyle = g; ctx.fillRect(a[0], a[1] - 80 * U * k, b[0] - a[0], 160 * U * k); ctx.restore();
    _w_bblock(ctx, E, pr, key, x0, y0, z0, w, h, d, '#CF0C24', { top: '#CF3C49', flat: true, gloss: true, stitch: false });
    if (_w_brkState(E, key).fly > 0) return;
    // pins stuck in the top: steel shafts with candy heads
    const n = Math.max(2, Math.round(w / (55 * U)));
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const X = x0 + (i + .5) * w / n, Zp = z0 + d * (.3 + .4 * _w_h(key + i, 5)), b = pr(X, y0 + h, Zp), tp = pr(X + (_w_h(i, key) - .5) * 20 * U, y0 + h + 60 * U, Zp), kk = b[2];
      ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(tp[0], tp[1]); ctx.lineWidth = 6 * U * kk; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3 * U * kk; ctx.strokeStyle = '#E6E8F2'; ctx.stroke();
      circle(ctx, tp[0], tp[1], 11 * U * kk); ctx.fillStyle = ['#F0DA6C', '#59B5EB', '#FFFFFF', '#A481F0'][(i + key) % 4]; ctx.fill(); ctx.lineWidth = 2.6 * U * Math.pow(kk, .45); ctx.strokeStyle = INK; ctx.stroke();
    }
    ctx.restore();
  }
  // finish arch with a label (WIN), standing at (X, Y, Z)
  function _w_arch(ctx, E, pr, X, Y, Z, w, h, label, t) {
    const pw = w * .14, lit = E.night;
    for (const sd of [-1, 1]) _w_spool(ctx, pr, X + sd * (w / 2 - pw / 2), Z + pw / 2, pw * .42, Y, h, sd < 0 ? '#ED85AF' : '#59B5EB', { n: 16 });
    const bh = h * .26;
    const glow = .5 + .5 * Math.sin(t * 4);
    const p = pr(X, Y + h + bh / 2, Z), k = p[2];
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], w * .8 * k); g.addColorStop(0, rgba('#CFB64E', .35 + .2 * glow + .2 * lit)); g.addColorStop(1, 'rgba(255,227,107,0)'); ctx.fillStyle = g; ctx.fillRect(p[0] - w * k, p[1] - w * k, w * 2 * k, w * 2 * k); ctx.restore();
    _w_block(ctx, pr, X - w / 2 - pw * .3, Y + h, Z - pw * .2, w + pw * .6, bh, pw * 1.4, '#FFC62E', { gloss: true, front: (c, fw, fh, l) => { _w_label(c, label, fw / 2, fh * .55, fw * .56, fh * .8, '#FFFFFF', l * 1.2, LUCKY); for (const sx of [.12, .88]) _w_pstar(c, fw * sx, fh * .5, fh * .3, l * .8); } });
  }
  // sign board on two posts. o: { col, text, sub, textCol }
  function _w_board(ctx, E, pr, X, Z, w, h, y0, o = {}) {
    for (const sd of [-.32, .32]) _w_block(ctx, pr, X + sd * w - 12 * U, 0, Z + 10 * U, 24 * U, y0 + 10 * U, 24 * U, E.c(_w_WOOD), { lw: 3.6 * U });
    const bc = E.c(o.col || '#422FB1');
    _w_block(ctx, pr, X - w / 2, y0, Z, w, h, 40 * U, bc, {
      gloss: true, stitch: false, front: (c, fw, fh, l) => {
        rrect(c, fw * .04, fh * .08, fw * .92, fh * .84, fh * .2); _w_dash(c, l * .6, _w_thread(bc), l * 2.4);
        _w_pstar(c, fw * .04, fh * .1, fh * .2, l * .8, { back: '#ED85AF' });
        if (o.sub) { _w_label(c, o.text, fw / 2, fh * .38, fw * .76, fh * .34, o.textCol || '#FFFFFF', l, TITLE); c.fillStyle = '#CF2F56'; rrect(c, fw * .22, fh * .58, fw * .56, fh * .26, fh * .13); c.fill(); c.lineWidth = l * .6; c.strokeStyle = INK; c.stroke(); _w_label(c, o.sub, fw / 2, fh * .71, fw * .5, fh * .2, '#FFFFFF', 0, TITLE); }
        else _w_label(c, o.text, fw / 2, fh * .52, fw * .84, fh * .5, o.textCol || '#FFFFFF', l, TITLE);
      }
    });
  }
  // stone pillar (8-gon) from the sea up to y1
  const _w_pillar = (ctx, pr, X, Z, r, y0, y1, col) => _w_prism(ctx, pr, X, Z, r, y0, y1, 8, col, { top: lighten(col, .18) });
  // round game platform with its top at Y, centred at (X, Zc): kind 'button' | 'spool' | 'thimble'. Breaks and glitches like _w_bblock.
  function _w_rplat(ctx, E, pr, key, kind, X, Y, Zc, w, d, h, col, fixed) {
    const [gx, gy] = fixed ? [0, 0] : _w_goff(E, key), cc = fixed ? E.c(col) : _w_kc(E, col, key), st = fixed ? { crack: 0, fly: 0 } : _w_brkState(E, key);
    if (st.fly > 0) { _w_debris(ctx, pr, key, X - w / 2, Y - h, Zc - d / 2, w, h, d, cc, st.fly); return; }
    X += gx; Y += gy;
    const r = w / 2, rz = d / 2, y0 = Y - h;
    if (kind === 'spool') {
      h *= 2.6; const fh = h * .12; const y0 = Y - h;
      _w_prism(ctx, pr, X, Zc, r, y0, y0 + fh, 28, E.c(_w_WOOD), { rz, top: E.c(lighten(_w_WOOD, .15)) });
      const B = _w_prism(ctx, pr, X, Zc, r * .78, y0 + fh, Y - fh, 28, cc, { rz: rz * .78 });
      ctx.beginPath(); for (let i = 1; i < 3; i++) { const Yl = y0 + fh + (h - 2 * fh) * i / 3; for (let m = 0; m <= 14; m++) { const a = Math.PI + m / 14 * Math.PI, q = pr(X + Math.cos(a) * r * .78, Yl, Zc + Math.sin(a) * rz * .78); m ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } } ctx.lineWidth = Math.max(.8, B.lw * .45); ctx.strokeStyle = darken(cc, .18); ctx.stroke();
      _w_prism(ctx, pr, X, Zc, r, Y - fh, Y, 28, E.c(_w_WOOD), { rz, top: E.c(lighten(_w_WOOD, .18)) });
      _w_ring(ctx, pr, X, Y + 1, Zc, r * .22, rz * .22, 18); ctx.fillStyle = E.c(darken(_w_WOOD, .35)); ctx.fill();
      _w_ring(ctx, pr, X, Y + 1, Zc, r * .62, rz * .62, 28); _w_dash(ctx, Math.max(1, B.lw * .4), E.c(darken(_w_WOOD, .25)), Math.max(3, 12 * U * B.k));
    } else if (kind === 'thimble') {
      const top = lighten(cc, .2);
      const B = _w_prism(ctx, pr, X, Zc, r, y0, Y, 28, cc, { rz, top });
      ctx.beginPath(); for (let m = 0; m <= 14; m++) { const a = Math.PI + m / 14 * Math.PI, q = pr(X + Math.cos(a) * r, y0 + h * .3, Zc + Math.sin(a) * rz); m ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.lineWidth = Math.max(.8, B.lw * .6); ctx.strokeStyle = darken(cc, .2); ctx.stroke();
      // dimples on the top
      const ps = [], k = B.k; for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) { const u = (i + (j & 1) * .5) * .24, v = j * .3; if (u * u + v * v > .75) continue; ps.push(pr(X + u * r, Y + 1, Zc + v * rz)); }
      if (k * r > 30) { ctx.beginPath(); const dr = r * .05 * k; for (const q of ps) { ctx.moveTo(q[0] + dr, q[1]); ctx.ellipse(q[0], q[1], dr, dr * .5, 0, 0, TAU); } ctx.fillStyle = darken(top, .16); ctx.fill(); }
    } else {
      const top = lighten(cc, .16);
      const B = _w_prism(ctx, pr, X, Zc, r, y0, Y, 28, cc, { rz, top });
      _w_ring(ctx, pr, X, Y + 1, Zc, r * .78, rz * .78, 28); ctx.lineWidth = Math.max(1, B.lw * .8); ctx.strokeStyle = darken(cc, .14); ctx.stroke();
      const hp = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => pr(X + a * r * .18, Y + 1, Zc + b * rz * .2)), hr = r * .07 * B.k;
      if (hr > 1.5) { ctx.beginPath(); for (const q of hp) { ctx.moveTo(q[0] + hr, q[1]); ctx.ellipse(q[0], q[1], hr, hr * .55, 0, 0, TAU); } ctx.fillStyle = darken(cc, .42); ctx.fill();
        ctx.beginPath(); ctx.moveTo(hp[0][0], hp[0][1]); ctx.lineTo(hp[2][0], hp[2][1]); ctx.moveTo(hp[1][0], hp[1][1]); ctx.lineTo(hp[3][0], hp[3][1]); ctx.lineCap = 'round'; ctx.lineWidth = hr * .8; ctx.strokeStyle = _w_CREAM; ctx.stroke(); }
    }
    if (st.crack > 0) { const a = pr(X - r * .4, Y + 1, Zc - rz * .2), b = pr(X + r * .1, Y + 1, Zc + rz * .1), c2 = pr(X + r * .45 * st.crack, Y + 1, Zc - rz * .3); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c2[0], c2[1]); ctx.lineWidth = 4 * U * b[2]; ctx.strokeStyle = INK; ctx.stroke(); }
  }

  // ---------- sea surfaces: lava / ice / water / void ----------
  // f = freeze 0..1 (lava only). Draws the plane and its surface detail.
  function _w_sea(ctx, E, kind, Y, f = 0) {
    const V = E.V, t = E.t, pr = (X, Yy, Z) => _w_P(V, X, Yy, Z, 1);
    ctx.save(); SCREEN(ctx);
    if (kind === 'void') { ctx.restore(); return; }
    if (kind === 'water') {
      _w_ground(ctx, E, E.c('#0D78C6'), { y: Y, haze: mixc(E.c('#4C9CCF'), E.T.haze, .4), near: E.c('#0760B6'), line: false });
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineCap = 'round';
      for (let j = 0; j < 26; j++) {
        const Z = _w_ZF * (.5 + j * j * .02 + j * .12), [xa, xb] = _w_xr(V, Z, .1), sp = 380 * U;
        for (let X = Math.floor(xa / sp) * sp; X < xb; X += sp) {
          const hh = _w_h(X * .01 + j, 3); if (hh > .45) continue;
          const xx = X + hh * sp + Math.sin(t * .8 + j + X) * 30 * U, a = pr(xx, Y, Z), b = pr(xx + 120 * U, Y, Z);
          ctx.lineWidth = Math.max(1, 5 * U * a[2]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo((a[0] + b[0]) / 2, a[1] - 6 * U * a[2], b[0], b[1]); ctx.stroke();
        }
      }
      ctx.restore(); return;
    }
    // lava (and its frozen state)
    const LK = LOOK.on();
    const L0 = LK ? LOOK.c('lava.main', '#DE4C23') : '#DE4C23', L1 = LK ? LOOK.c('lava.hot', '#FFB13B') : '#FFB13B', Lnear = LK ? LOOK.c('lava.deep', '#BD2A13') : '#BD2A13', I0 = '#77AFCB', I1 = '#F2FBFF', Inear = '#4695C5';
    const base = mixc(L0, I0, f), hl = mixc(L1, I1, f), near = mixc(Lnear, Inear, f);
    _w_ground(ctx, E, base, { y: Y, haze: mixc(mixc('#F28735', '#CFEFFF', f), E.T.haze, .12), near, mid: base, line: false });
    // surface blobs (crust / frost patches)
    for (let j = 0; j < 22; j++) {
      const Z = _w_ZF * (.45 + j * .1 + j * j * .022), sp = 330 * U * (1 + j * .08), [xa, xb] = _w_xr(V, Z, .1);
      for (let X = Math.floor(xa / sp) * sp; X < xb; X += sp) {
        const hh = _w_h(X * .013 + j * 7.7, 11); if (hh > (LK && f < .5 ? .3 : .55)) continue;   // v10.2: fewer, smaller hot patches (the deep red reads as depth)
        const xx = X + hh * sp * 1.5, rx = (40 + 110 * _w_h(X + j, 12)) * U * (LK && f < .5 ? .7 : 1), zz = Z + (_w_h(X, j) - .5) * 60 * U;
        _w_ring(ctx, pr, xx, Y, zz, rx, rx * .45, 14);
        ctx.fillStyle = hl; ctx.fill();
        const k = pr(xx, Y, zz)[2]; ctx.lineWidth = Math.max(.8, 3.4 * U * k); ctx.strokeStyle = mixc('#BB3B03', '#3B89B9', f); ctx.stroke();
      }
    }
    if (LK && f < .5) {
      // v10.2 deep channels: dark, slow-moving bands of the deep colour across the surface (depth, not decoration)
      ctx.save(); ctx.lineCap = 'round';
      for (let j = 0; j < 12; j++) {
        const Z = _w_ZF * (.5 + j * .16 + j * j * .03), [xa, xb] = _w_xr(V, Z, .1), sp = 520 * U * (1 + j * .1);
        for (let X = Math.floor(xa / sp) * sp; X < xb; X += sp) {
          if (_w_h(X * .007 + j, 21) > .5) continue;
          const xx = X + _w_h(X, 22 + j) * sp + Math.sin(t * .35 + j) * 30 * U, a0 = pr(xx, Y, Z), b0 = pr(xx + 260 * U, Y, Z + 40 * U);
          ctx.lineWidth = Math.max(1, 16 * U * a0[2]); ctx.strokeStyle = rgba(mixc(LOOK.c('lava.deep', '#A92028'), '#000000', .15), .55);
          ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.quadraticCurveTo((a0[0] + b0[0]) / 2, a0[1] + 10 * U * a0[2], b0[0], b0[1]); ctx.stroke();
        }
      }
      // bubbles: each grows, holds a moment and pops on its own clock (pure in t), only in the near lava
      for (let i = 0; i < 26; i++) {
        const per = 1.6 + _w_h(i, 31) * 1.6, ph = ((t + _w_h(i, 32) * per) % per) / per, Z = _w_ZF * (.5 + _w_h(i, 33) * 1.2);
        const [xa, xb] = _w_xr(V, Z, .05), xx = lerp(xa, xb, _w_h(i, 34)), q = pr(xx, Y, Z), r = (6 + 14 * _w_h(i, 35)) * U * q[2];
        if (ph < .8) { const g = smooth(ph / .8); ctx.beginPath(); ctx.arc(q[0], q[1] - r * g * .6, r * g, Math.PI, 0); ctx.fillStyle = LOOK.c('lava.hot', '#FFD16B'); ctx.fill(); ctx.lineWidth = Math.max(.8, 2.4 * U * q[2]); ctx.strokeStyle = rgba('#8A1A10', .8); ctx.stroke(); }
        else { const pk = (ph - .8) / .2; ctx.beginPath(); for (let a = 0; a < 5; a++) { const an = Math.PI + a * Math.PI / 4; ctx.moveTo(q[0] + Math.cos(an) * r * (1 + pk), q[1] + Math.sin(an) * r * (1 + pk) - r * .4); ctx.lineTo(q[0] + Math.cos(an) * r * (1.4 + pk * 1.4), q[1] + Math.sin(an) * r * (1.4 + pk * 1.4) - r * .4); } ctx.lineWidth = Math.max(.8, 2.2 * U * q[2]); ctx.strokeStyle = rgba(LOOK.c('lava.hot', '#FFD16B'), 1 - pk); ctx.stroke(); }
      }
      ctx.restore();
    }
    // glitter: twinkling 4-point sparkles on the surface (warm on lava, white on ice)
    { const gc = mixc('#CFBF6C', '#FFFFFF', f);
      ctx.fillStyle = gc;
      for (let i = 0; i < 70; i++) {
        const Z = _w_ZF * (.5 + _w_h(i, 51) * _w_h(i, 52) * 5), [xa, xb] = _w_xr(V, Z, -.02), X = lerp(xa, xb, _w_h(i, 53));
        const tw = Math.max(0, Math.sin(t * (2 + _w_h(i, 54) * 3) + i * 1.7)), p = pr(X, Y + 2, Z), r = (14 + 20 * _w_h(i, 55)) * U * p[2] * tw;
        if (r < 1) continue;
        ctx.globalAlpha = .9 * tw; ctx.beginPath(); ctx.moveTo(p[0], p[1] - r); ctx.quadraticCurveTo(p[0], p[1], p[0] + r * .7, p[1]); ctx.quadraticCurveTo(p[0], p[1], p[0], p[1] + r); ctx.quadraticCurveTo(p[0], p[1], p[0] - r * .7, p[1]); ctx.quadraticCurveTo(p[0], p[1], p[0], p[1] - r); ctx.fill();
      }
      ctx.globalAlpha = 1; }
    // glow over the surface
    if (f < 1) {
      const hz = pr(CX, Y, _w_ZF * 25)[1];
      const g = ctx.createLinearGradient(0, hz - 140 * U, 0, hz + 40 * U); g.addColorStop(0, 'rgba(255,170,60,0)'); g.addColorStop(1, rgba('#CF9442', .5 * (1 - f)));
      ctx.fillStyle = g; ctx.fillRect(0, hz - 140 * U, W, 180 * U);
    }
    // bubbles
    if (f < .9) {
      for (let i = 0; i < 14; i++) {
        const per = 2.2 + _w_h(i, 21) * 1.6, u = ((t / per + _w_h(i, 22)) % 1 + 1) % 1, cyc = Math.floor(t / per + _w_h(i, 22));
        const Z = _w_ZF * (.7 + _w_h(i + cyc * 13, 23) * 3.2), [xa, xb] = _w_xr(V, Z, -.05), X = lerp(xa, xb, _w_h(i + cyc * 7, 24));
        const p = pr(X, Y, Z), k = p[2] * (1 - f), R = (50 + 60 * _w_h(i, 25)) * U * k;
        if (u < .72) {
          const r = R * easeOut(u / .72);
          ctx.beginPath(); ctx.ellipse(p[0], p[1], r, r * .9, 0, Math.PI, 0); ctx.closePath();
          ctx.fillStyle = '#CF9442'; ctx.fill(); ctx.lineWidth = Math.max(1, 3.4 * U * p[2]); ctx.strokeStyle = '#B73603'; ctx.stroke();
          ctx.fillStyle = 'rgba(255,240,190,.8)'; ellipse(ctx, p[0] - r * .35, p[1] - r * .55, r * .22, r * .12, -.5); ctx.fill();
        } else if (u < .9) {
          const e = (u - .72) / .18;
          for (let m = 0; m < 6; m++) { const a = -Math.PI * (.15 + .7 * m / 5), d = R * (.6 + 2 * e); circle(ctx, p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d * .9 + R * 2.5 * e * e, R * .22 * (1 - e)); ctx.fillStyle = '#CF9A43'; ctx.fill(); }
          ctx.beginPath(); ctx.ellipse(p[0], p[1], R * (1 + e), R * .35 * (1 + e), 0, 0, TAU); ctx.lineWidth = Math.max(1, 4 * U * p[2] * (1 - e)); ctx.strokeStyle = '#F0DA6C'; ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  // freeze FX over a lava sea: cracks, steam, snow
  function _w_freezeFx(ctx, E, Y, f, cx, cz, part) {
    if (f <= 0) return;
    if (part === 'snow') return _w_snow(ctx, E, clamp((f - .5) / .3));
    const V = E.V, t = E.t, pr = (X, Yy, Z) => _w_P(V, X, Yy, Z, 1);
    ctx.save(); SCREEN(ctx);
    const ck = clamp((f - .45) / .45);
    if (ck > 0) {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 0; i < 14; i++) {
        const r = rng(i * 7.7 + 3); let a = i / 14 * TAU + r() * .3, X = cx + Math.cos(a) * 600 * U, Z = cz + Math.sin(a) * 380 * U;
        const pts = [[X, Z]], n = Math.round(2 + 6 * ck);
        for (let m = 0; m < n; m++) { a += (r() - .5) * .8; X += Math.cos(a) * 260 * U; Z += Math.sin(a) * 200 * U; if (Z < _w_ZF * .3) break; pts.push([X, Z]); }
        ctx.beginPath(); pts.forEach((q, m) => { const p = pr(q[0], Y, q[1]); m ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
        ctx.lineWidth = 6 * U * V.z; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke(); ctx.lineWidth = 2.6 * U * V.z; ctx.strokeStyle = rgba('#135FA3', .8); ctx.stroke();
      }
    }
    const steam = Math.sin(Math.PI * clamp(f / .85));
    if (steam > .02) {
      for (let i = 0; i < 22; i++) {
        const u = ((t * .45 + _w_h(i, 31)) % 1), Z = _w_ZF * (.8 + _w_h(i, 32) * 2.5), [xa, xb] = _w_xr(V, Z, -.05), X = lerp(xa, xb, _w_h(i, 33));
        const p = pr(X, Y + u * 520 * U, Z), r = (40 + 90 * u) * U * p[2];
        ctx.globalAlpha = steam * (1 - u) * .85; ctx.fillStyle = '#FFFFFF';
        circle(ctx, p[0], p[1], r); ctx.fill(); circle(ctx, p[0] + r * .7, p[1] + r * .2, r * .7); ctx.fill(); circle(ctx, p[0] - r * .7, p[1] + r * .25, r * .6); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  // falling snowflakes in screen space, amount sn 0..1
  function _w_snow(ctx, E, sn) {
    const t = E.t;
    ctx.save(); SCREEN(ctx);
    if (sn > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineCap = 'round';
      for (let i = 0; i < 46; i++) {
        const x = (_w_h(i, 41) * W * 1.1 + Math.sin(t * 1.3 + i) * 30 * U) % W, y = ((_w_h(i, 42) * H + t * (90 + 90 * _w_h(i, 43)) * U) % (H * 1.05)) - 20 * U, r = (5 + 9 * _w_h(i, 44)) * U;
        ctx.globalAlpha = sn; ctx.lineWidth = 2.2 * U; ctx.beginPath();
        for (let m = 0; m < 3; m++) { const a = m * Math.PI / 3 + t * .8 + i; ctx.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  // glowing lava (or frost) ring where an object meets the surface
  function _w_meniscus(ctx, pr, X, Y, Z, rx, rz, f) {
    _w_ring(ctx, pr, X, Y + 1, Z, rx * 1.08, rz * 1.08, 28);
    const k = pr(X, Y, Z)[2];
    ctx.lineWidth = Math.max(1.5, 14 * U * k); ctx.strokeStyle = rgba(mixc('#CFB350', '#FFFFFF', f), .85); ctx.stroke();
  }

  // ---------- obby ----------
  // SETS.obby(ctx, cam, t, o)  o: { time, below 'lava'|'void'|'water', stage (label), break 0..1, breakT0, glitch, move (0..1 moving-platform amplitude, default 1), sky, fg }
  //   spots: start, c, l, r, ll, rr, win (on the far finish, not at q 1), each [x, y] on the platform tops at time t
  SETS.obby = function (ctx, cam, t, o = {}) {
    const E = _w_env(ctx, cam, t, o, { below: 'lava' }), T = E.T, pr = E.pr, ZF = _w_ZF; o = E.o;
    const below = o.below, seaY = -760 * U, mv = o.move ?? 1;
    _w_sky(ctx, E, below === 'void' ? { below: '#120C2E', bot: mixc(T.bot, '#8472CF', .3) } : {});
    _w_sea(ctx, E, below, seaY, 0);
    if (below === 'void') {
      ctx.save(); SCREEN(ctx);
      for (let i = 0; i < 40; i++) { const x = _w_h(i, 61) * W, y = ((_w_h(i, 62) * H - E.t * (30 + 50 * _w_h(i, 63)) * U) % H + H) % H; ctx.fillStyle = rgba('#8A74CF', .25 + .3 * _w_h(i, 64)); ctx.fillRect(x, Math.max(y, _w_P(E.V, CX, 0, ZF * 30)[1]), 3 * U, 3 * U); }
      ctx.restore();
    }
    const cols = ['#59B5EB', '#F0DA6C', '#8ADB58', '#ED85AF', '#A481F0', '#5CDBCC', '#F09D73'], kinds = ['button', 'spool', 'thimble'];
    const plat = (key, X, Y, Z, w, d, col, supp) => {
      _w_add(E, Z + d / 2, c => {
        const st = _w_brkState(E, key);
        if (supp && below !== 'void' && st.fly <= 0) _w_pillar(c, pr, X, Z + d / 2, Math.min(w, d) * .28, seaY, Y - 70 * U, E.c('#6557C2'));
        _w_rplat(c, E, pr, key, kinds[key % 3], X, Y, Z + d / 2, w, d, 70 * U, col);
        if (below === 'lava' && supp && st.fly <= 0) _w_meniscus(c, pr, X, seaY, Z + d / 2, Math.min(w, d) * .3, Math.min(w, d) * .3, 0);
      });
    };
    // subject platforms at q = 1
    const sw = _w_LONG ? 1 : .8;
    const P = [
      { k: 1, X: CX - 470 * U * sw, Y: 0, w: 330 * U, col: cols[0], supp: true },
      { k: 2, X: CX, Y: 50 * U + Math.sin(t * 1.6) * 40 * U * mv, w: 280 * U, col: cols[1] },
      { k: 3, X: CX + 470 * U * sw + Math.sin(t * 1.1 + 1) * 70 * U * mv, Y: -10 * U, w: 300 * U, col: cols[2] },
      { k: 4, X: CX - 1000 * U, Y: -40 * U, w: 320 * U, col: cols[3], supp: true },
      { k: 5, X: CX + 1020 * U, Y: 30 * U, w: 300 * U, col: cols[4] },
    ];
    for (const q of P) plat(q.k, q.X, q.Y, ZF - 150 * U, q.w, 300 * U, q.col, q.supp);
    // checkpoint flag on the start platform
    _w_add(E, ZF + 150 * U, c => { if (_w_brkState(E, 1).fly <= 0) _w_flag(c, pr, P[0].X - 70 * U, P[0].Y, ZF + 60 * U, 420 * U, '#ED85AF', t, { pad: false }); });
    // kill bricks between the subject platforms, slightly behind
    for (const [i, X] of [[0, CX - 235 * U * sw], [1, CX + 235 * U * sw]]) _w_add(E, ZF + 330 * U, c => _w_kill(c, E, pr, 20 + i, X - 75 * U, -120 * U, ZF + 250 * U, 150 * U, 34 * U, 160 * U));
    // the course winding into the distance up to the WIN arch
    const R = rng(E.seed * 5 + 2);
    let X = CX + 300 * U, Y = 40 * U, Z = ZF * 1.6;
    const course = [];
    for (let i = 0; i < 16; i++) {
      X += (R() - .5) * 900 * U + Math.sin(i * .9) * 300 * U; Y += (40 + R() * 90) * U; Z += (260 + i * 40) * U;
      const moving = i % 4 === 2, mx = moving ? Math.sin(t * 1.3 + i) * 160 * U * mv : 0;
      course.push({ X: X + mx, Y, Z, w: (220 + R() * 180) * U, d: (180 + R() * 120) * U, col: cols[i % cols.length], kill: i % 5 === 3, supp: R() < .45 });
    }
    course.forEach((q, i) => {
      if (q.kill) _w_add(E, q.Z + q.d / 2, c => _w_kill(c, E, pr, 40 + i, q.X - q.w / 2, q.Y - 40 * U, q.Z, q.w, 40 * U, q.d));
      else plat(60 + i, q.X, q.Y, q.Z, q.w, q.d, q.col, q.supp);
      if (i === 7) _w_add(E, q.Z + q.d / 2 - 1, c => _w_flag(c, pr, q.X, q.Y, q.Z + q.d / 2, 380 * U, '#ED85AF', t + i, { pad: false }));
    });
    const fin = course[course.length - 1];
    _w_add(E, fin.Z + 60 * U, c => { _w_arch(c, E, pr, fin.X, fin.Y, fin.Z + fin.d * .3, 700 * U, 620 * U, o.win || 'WIN', t); });
    // truss towers and pillars out of the sea
    for (let i = -3; i <= 3; i++) {
      const Zt = ZF * (2.2 + _w_h(i, 71) * 3.5), Xt = CX + i * 900 * U * (Zt / ZF) * .45;
      if (_w_h(i, 72) < .5) _w_add(E, Zt, c => { _w_spool(c, pr, Xt, Zt, 110 * U, seaY, (1800 + _w_h(i, 73) * 1600) * U, E.c(cols[(i + 7) % cols.length]), { n: 16 }); if (below === 'lava') _w_meniscus(c, pr, Xt, seaY, Zt, 145 * U, 145 * U, 0); });
      else if (below === 'lava') _w_add(E, Zt, c => { _w_prism(c, pr, Xt, Zt + 120 * U, 130 * U, seaY, seaY + (900 + _w_h(i, 74) * 900) * U, 8, E.c('#453499'), { top: E.c('#6656AF') }); _w_meniscus(c, pr, Xt, seaY, Zt + 120 * U, 150 * U, 150 * U, 0); });
    }
    // stage sign
    const stage = o.stage ?? 'STAGE 12';
    _w_add(E, ZF * 1.9, c => { const Xs = CX - 900 * U, Zs = ZF * 1.9; _w_pillar(c, pr, Xs, Zs + 100 * U, 120 * U, seaY, -60 * U, E.c('#6557C2')); _w_block(c, pr, Xs - 260 * U, -60 * U, Zs - 100 * U, 520 * U, 60 * U, 360 * U, E.c('#CFBA7A'), { studs: 5 }); _w_board(c, E, pr, Xs, Zs, 560 * U, 230 * U, 300 * U, { col: '#422FB1', text: o.title || 'OBBY', sub: stage }); });
    // islands far away
    for (let k = -2; k <= 2; k++) { if (_w_h(k, E.seed + 80) > .6) continue; const Zi = ZF * (6 + _w_h(k, 81) * 4), Xi = CX + k * 1500 * U * Zi / ZF * .3, Yi = (1400 + _w_h(k, 82) * 1800) * U; _w_add(E, Zi, c => _w_island(c, pr, Xi, Yi, Zi, 700 * U, k + 3, { c: x => mixc(E.c(x), T.haze, .3), t })); }
    // foreground: a near platform corner + kill brick
    if (o.fg !== false) _w_addFg(E, ZF / 1.5, c => { const p = (X, Y, Z) => _w_P(E.V, X, Y, Z), ex = _w_edgeX(E.V, 1.5, 1, 100 * U); _w_rplat(c, E, p, 90, 'button', ex + 210 * U, -170 * U, ZF / 1.5 + 150 * U, 420 * U, 300 * U, 90 * U, cols[5]); });
    const top = q => [q.X, FLOOR - q.Y];
    return _w_finish(E, { start: top(P[0]), l: top(P[0]), c: top(P[1]), r: top(P[2]), ll: top(P[3]), rr: top(P[4]) }, { course });
  };

  // ---------- lava: the floor is lava ----------
  // SETS.lava(ctx, cam, t, o)  o: { time, level 0..1 (lava rises from far below the island to its top), freeze 0..1 (lava -> cracked ice with steam and snow),
  //   tower (spiral tower, default true), sign, break, glitch, sky, fg }
  //   spots: c, l, r (island top), high1, high2 (raised slabs)
  SETS.lava = function (ctx, cam, t, o = {}) {
    const E = _w_env(ctx, cam, t, o), T = E.T, pr = E.pr, ZF = _w_ZF; o = E.o;
    const f = clamp(o.freeze || 0), lvY = lerp(-340 * U, -12 * U, o.level ?? 0);
    const hot = 1 - f;
    const wk = hot * (1 - .6 * T.lights), lbot = mixc(mixc(T.bot, '#FF9A48', .8 * wk), '#BFE6FF', .5 * f);
    _w_sky(ctx, E, { bot: lbot, mid: T.mid, stops: [[0, T.top], [.5, T.mid], [.82, mixc(mixc(T.mid, '#F27AB4', .75 * wk), '#BFE6FF', .5 * f)], [1, lbot]] });
    _w_sea(ctx, E, 'lava', lvY, f);
    const stone = E.c('#6557C2'), stoneTop = E.c('#9D91EB');
    // central island: a giant thimble with a dimpled top and a stitched rim
    _w_add(E, ZF + 10 * U, c => {
      const th = E.c('#32A8A0'), thT = E.c('#72DBD1');
      _w_prism(c, pr, CX, ZF + 60 * U, 600 * U, lvY, 0, 32, th, { rz: 330 * U, top: thT });
      _w_ring(c, pr, CX, 1, ZF + 60 * U, 545 * U, 290 * U, 48); _w_dash(c, 3.4 * U * E.V.z, E.c('#493D99'), 16 * U * E.V.z);
      const ps = []; for (let j = -3; j <= 3; j++) for (let i = -8; i <= 8; i++) { const u = (i + (j & 1) * .5) / 8.6, v = j / 3.6; if (u * u + v * v > .78) continue; ps.push(pr(CX + u * 600 * U, 1, ZF + 60 * U + v * 330 * U)); }
      c.beginPath(); for (const q of ps) { const r = 13 * U * q[2]; c.moveTo(q[0] + r, q[1]); c.ellipse(q[0], q[1], r, r * .45, 0, 0, TAU); } c.fillStyle = E.c('#B9B0F5'); c.fill();
      _w_meniscus(c, pr, CX, lvY, ZF + 60 * U, 600 * U, 330 * U, f);
    });
    // raised slabs on stone posts
    const slabs = [{ k: 5, X: CX - (_w_LONG ? 820 : 600) * U, Y: 210 * U, col: '#ED85AF', w: 300 * U }, { k: 6, X: CX + (_w_LONG ? 840 : 610) * U, Y: 340 * U, col: '#59B5EB', w: 280 * U }];
    for (const s of slabs) _w_add(E, ZF + 160 * U, c => {
      const st = _w_brkState(E, s.k);
      if (st.fly <= 0) { _w_pillar(c, pr, s.X, ZF + 100 * U, 70 * U, lvY, s.Y - 60 * U, stone); _w_meniscus(c, pr, s.X, lvY, ZF + 100 * U, 80 * U, 80 * U, f); }
      _w_rplat(c, E, pr, s.k, 'button', s.X, s.Y, ZF + 30 * U, s.w, 260 * U, 60 * U, s.col);
    });
    // dark pillars and coloured slabs across the sea
    const cols = ['#F0DA6C', '#8ADB58', '#F09D73', '#A481F0', '#5CDBCC', '#ED85AF'];
    for (let i = -6; i <= 6; i++) {
      const Zp = ZF * (1.8 + _w_h(i, 91) * 4.5), Xp = CX + i * 520 * U * Zp / ZF * .42 + (_w_h(i, 92) - .5) * 300 * U, hp = (300 + _w_h(i, 93) * 900) * U;
      if (_w_h(i, 94) < .55) if (-340 * U + hp > lvY + 20 * U) _w_add(E, Zp, c => { _w_spool(c, pr, Xp, Zp, 120 * U, lvY, -340 * U + hp - lvY, E.c(cols[(i + 9) % cols.length]), { n: 16 }); _w_meniscus(c, pr, Xp, lvY, Zp, 155 * U, 155 * U, f); });
      else if (-340 * U + hp * .5 > lvY) _w_add(E, Zp, c => _w_rplat(c, E, pr, 110 + i, 'button', Xp, -340 * U + hp * .5 + 60 * U, Zp + 110 * U, 320 * U, 220 * U, 60 * U, cols[(i + 6) % cols.length]));
    }
    // spiral tower
    if (o.tower !== false) {
      const Xt = CX + (_w_LONG ? 700 : 380) * U, Zt = ZF * 5.2, rt = 300 * U, ht = 4200 * U;
      _w_add(E, Zt, c => { _w_spool(c, pr, Xt, Zt, rt, lvY, ht - lvY, E.c('#8F61C5'), { n: 20, lines: 22, top: (cc, p, k) => _w_pstar(cc, p[0], p[1] - 260 * U * k, 230 * U * k, 5 * U * Math.pow(k, .45), { back: '#ED85AF' }) }); _w_meniscus(c, pr, Xt, lvY, Zt, rt * 1.28, rt * 1.28, f); });
      for (let i = 0; i < 20; i++) {
        const a = i * .62, Xs = Xt + Math.cos(a) * rt * 1.25, Zs = Zt - Math.sin(a) * rt * 1.25, Ys = lvY + 260 * U + i * 190 * U;
        _w_add(E, Zs, c => _w_block(c, pr, Xs - 110 * U, Ys, Zs - 70 * U, 220 * U, 46 * U, 140 * U, E.c(cols[i % cols.length]), { lw: 3.6 * U }));
      }
    }
    // sign
    _w_add(E, ZF * 2, c => { const Xs = CX - (_w_LONG ? 1050 : 700) * U, Zs = ZF * 2; _w_prism(c, pr, Xs, Zs + 80 * U, 260 * U, lvY, 0, 8, stone, { top: stoneTop }); _w_meniscus(c, pr, Xs, lvY, Zs + 80 * U, 260 * U, 260 * U, f); _w_board(c, E, pr, Xs, Zs, 580 * U, 240 * U, 260 * U, { col: '#422FB1', text: o.sign || 'FLOOR IS LAVA', sub: f > .6 ? 'FROZEN!' : 'DON\'T TOUCH' }); });
    // islands far away
    for (let k = -2; k <= 2; k++) { if (_w_h(k, E.seed + 95) > .5) continue; const Zi = ZF * (7 + _w_h(k, 96) * 3), Xi = CX + k * 1600 * U * Zi / ZF * .3, Yi = (1600 + _w_h(k, 97) * 1600) * U; _w_add(E, Zi, c => _w_island(c, pr, Xi, Yi, Zi, 700 * U, k + 5, { c: x => mixc(E.c(x), T.haze, .3), t })); }
    // freeze fx over everything in the sea (cracks/steam drawn before items, snow after)
    _w_freezeFx(ctx, E, lvY, f, CX, ZF * 1.2, 'surface');
    if (f > .5) _w_addFg(E, 1, c => _w_freezeFx(c, E, lvY, f, CX, ZF * 1.2, 'snow'));
    if (o.fg !== false) _w_addFg(E, ZF / 1.5, c => { const p = (X, Y, Z) => _w_P(E.V, X, Y, Z, 1), ex = _w_edgeX(E.V, 1.5, -1, 90 * U); _w_prism(c, p, ex - 250 * U, ZF / 1.5, 260 * U, lvY, -150 * U, 8, stone, { top: stoneTop }); _w_meniscus(c, p, ex - 250 * U, lvY, ZF / 1.5, 260 * U, 260 * U, f); });
    const res = _w_finish(E, _w_spots(FLOOR, { high1: [slabs[0].X, FLOOR - slabs[0].Y], high2: [slabs[1].X, FLOOR - slabs[1].Y] }), { lavaY: lvY });
    return res;
  };

  // ---------- tycoon ----------
  // SETS.tycoon(ctx, cam, t, o)  o: { time, build 0..1 (walls/roof/sign appear piece by piece), cash (number), item 'box'|'pizza'|'gem', title, buttons [[label, price, col]...],
  //   press (index of the pressed button), speed (belt speed), break, breakT0, glitch, sky, fg, noBoard (no cash board) }
  //   spots: c, l, r, ll, rr, btn0, btn1, btn2 (on the floor buttons), board (beside the cash board)
  SETS.tycoon = function (ctx, cam, t, o = {}) {
    const E = _w_env(ctx, cam, t, o, { build: 1 }), T = E.T, pr = E.pr, ZF = _w_ZF; o = E.o;
    const build = clamp(o.build), lit = E.night;
    _w_sky(ctx, E);
    ctx.save(); SCREEN(ctx);
    _w_felt(ctx, E, E.c(_w_MINT), { alt: E.c('#5AB842'), thread: E.c('#E6FFD6') });
    // the plot: a lilac fabric mat with a stitched hem
    const PX0 = CX - 1500 * U, PX1 = CX + 1500 * U, PZ0 = ZF * .35, PZ1 = ZF * 3.05, mat = E.c('#E37E5F');
    _w_gpoly(ctx, pr, [[PX0 - 40 * U, PZ0], [PX1 + 40 * U, PZ0], [PX1 + 40 * U, PZ1 + 40 * U], [PX0 - 40 * U, PZ1 + 40 * U]]); ctx.fillStyle = E.c('#DB583D'); ctx.fill();
    _w_gpoly(ctx, pr, [[PX0, PZ0], [PX1, PZ0], [PX1, PZ1], [PX0, PZ1]]); ctx.fillStyle = mat; ctx.fill();
    ctx.save(); _w_gpoly(ctx, pr, [[PX0, PZ0], [PX1, PZ0], [PX1, PZ1], [PX0, PZ1]]); ctx.clip(); _w_ggrid(ctx, E, 250 * U, PZ0, PZ1, E.c('#E66C4E'), .6, 0, { under: mat, dash: 14 * U }); ctx.restore();
    _w_gpoly(ctx, pr, [[PX0 + 30 * U, PZ0 + 30 * U], [PX1 - 30 * U, PZ0 + 30 * U], [PX1 - 30 * U, PZ1 - 30 * U], [PX0 + 30 * U, PZ1 - 30 * U]]); _w_dash(ctx, 3.4 * U * cam.z, E.c('#FFFFFF'), 16 * U * cam.z);
    ctx.restore();
    // conveyor    ctx.restore();
    // conveyor
    const BX0 = CX - 1150 * U, BX1 = CX + 820 * U, BZ = ZF * 1.5, BD = 300 * U, BH = 150 * U, spd = o.speed ?? 220 * U;
    _w_add(E, BZ + BD / 2, c => {
      // sewing-table conveyor: a measuring-tape trim, button wheels, a fabric belt with a running stitch
      _w_block(c, pr, BX0, 0, BZ, BX1 - BX0, BH, BD, E.c('#846BB7'), {
        stitch: false,
        front: (cc, fw, fh, l) => { cc.fillStyle = E.c('#F0DA6C'); cc.fillRect(0, 0, fw, fh * .24); cc.beginPath(); for (let x = 0, i = 0; x < fw; x += 20 * U, i++) { cc.moveTo(x, 0); cc.lineTo(x, fh * (i % 5 ? .08 : .15)); } cc.lineWidth = l * .45; cc.strokeStyle = INK; cc.stroke(); cc.lineWidth = l; cc.beginPath(); cc.moveTo(0, fh * .24); cc.lineTo(fw, fh * .24); cc.stroke(); for (let x = fw * .05; x < fw; x += fw * .12) _w_button2(cc, x, fh * .62, fh * .17, E.c('#ED85AF'), l * .8); },
        topFn: (cc, fw, fd, l) => { cc.fillStyle = E.c('#4EA29A'); cc.fillRect(0, fd * .12, fw, fd * .76); const gap = 60 * U, off = (t * spd) % gap; cc.beginPath(); for (let x = off - gap; x < fw; x += gap) { cc.moveTo(x, fd * .3); cc.lineTo(x + 34 * U, fd * .3); cc.moveTo(x, fd * .7); cc.lineTo(x + 34 * U, fd * .7); } cc.lineWidth = 7 * U; cc.lineCap = 'round'; cc.strokeStyle = E.c('#FFF6E0'); cc.stroke(); }
      });
    });
    // items riding the belt
    const kind = o.item || 'box', gap = 300 * U, len = BX1 - BX0;
    for (let i = 0; i < Math.ceil(len / gap); i++) {
      const X = BX0 + (((i * gap + t * spd) % len) + len) % len;
      _w_add(E, BZ + BD / 2 - 1, c => _w_item(c, pr, kind, X, BH, BZ + BD / 2, i));
    }
    // droppers (more appear as the tycoon is built)
    const nd = 1 + Math.floor(build * 3.2);
    for (let i = 0; i < Math.min(4, nd); i++) {
      const X = BX0 + 260 * U + i * 460 * U, a = i === 0 ? 1 : clamp((build - i * .28) / .1);
      if (a <= 0) continue;
      _w_add(E, BZ + BD / 2 - 2, c => {
        const dy = (1 - easeOut(a)) * 500 * U;
        _w_block(c, pr, X - 18 * U, BH, BZ + BD - 40 * U, 36 * U, 470 * U, 36 * U, E.c('#846BB7'), { alpha: a });
        _w_block(c, pr, X - 110 * U, 470 * U + dy, BZ + 40 * U, 220 * U, 190 * U, 220 * U, E.c(['#F09D73', '#59B5EB', '#A481F0', '#8ADB58'][i]), { alpha: a, gloss: true, front: (cc, fw, fh, l) => { cc.fillStyle = 'rgba(255,255,255,.85)'; rrect(cc, fw * .2, fh * .25, fw * .6, fh * .4, fh * .1); cc.fill(); _w_label(cc, 'DROP', fw / 2, fh * .46, fw * .5, fh * .26, INK, 0, TITLE); } });
        if (a >= 1) _w_spool(c, pr, X, BZ + 150 * U, 45 * U, 660 * U + dy, 110 * U, E.c(_w_CANDY[(i + 3) % 5]), { n: 14 });
        _w_block(c, pr, X - 45 * U, 420 * U + dy, BZ + 110 * U, 90 * U, 50 * U, 80 * U, E.c('#5A4392'), { alpha: a });
        const u = ((t * .9 + i * .37) % 1);
        if (a >= 1 && u < .4) _w_item(c, pr, kind, X, lerp(410 * U, BH, easeIn(u / .4)), BZ + BD / 2, i + 50);
      });
    }
    // collector bin with floating +$
    _w_add(E, BZ + BD / 2 + 5, c => {
      _w_block(c, pr, BX1, 0, BZ - 20 * U, 300 * U, 240 * U, BD + 40 * U, E.c('#5EB77C'), { gloss: true, front: (cc, fw, fh, l) => _w_label(cc, '$', fw / 2, fh * .55, fw * .5, fh * .7, '#FFFFFF', l, LUCKY) });
      for (let k = 0; k < 3; k++) {
        const u = (t * .8 + k / 3) % 1, p = pr(BX1 + 150 * U, 300 * U + u * 300 * U, BZ);
        c.globalAlpha = 1 - u; text(c, '+$' + (5 * (1 + Math.floor(build * 4))), p[0], p[1], 64 * U * p[2], '#34CF73', INK, 10 * U * p[2], LUCKY, 400); c.globalAlpha = 1;
      }
    });
    // cash board
    const cash = o.cash ?? Math.round(250 + build * 12000);
    const bX = CX - (_w_LONG ? 820 : 760) * U, bZ = ZF * 1.18;
    if (!o.noBoard) _w_add(E, bZ, c => {
      _w_block(c, pr, bX - 14 * U, 0, bZ + 20 * U, 28 * U, 300 * U, 28 * U, E.c(_w_WOOD));
      _w_block(c, pr, bX - 210 * U, 300 * U, bZ, 420 * U, 230 * U, 50 * U, E.c('#442786'), { stitch: false, front: (cc, fw, fh, l) => { cc.fillStyle = _w_CREAM; cc.fillRect(0, 0, fw, fh * .28); cc.lineWidth = l; cc.strokeStyle = INK; cc.beginPath(); cc.moveTo(0, fh * .28); cc.lineTo(fw, fh * .28); cc.stroke(); rrect(cc, fw * .04, fh * .36, fw * .92, fh * .56, fh * .12); _w_dash(cc, l * .5, '#8362BB', l * 2.2); _w_label(cc, 'CASH', fw / 2, fh * .15, fw * .5, fh * .2, '#442786', 0, TITLE); _w_pstar(cc, fw * .1, fh * .14, fh * .11, l * .6); _w_pstar(cc, fw * .9, fh * .14, fh * .11, l * .6); _w_label(cc, '$' + fmt(cash), fw / 2, fh * .64, fw * .84, fh * .44, '#5FCF7E', l, TITLE); } });
    });
    // floor buttons
    const btns = o.buttons || [['+1 DROPPER', '$50', '#5CB581'], ['UPGRADE', '$250', '#3878C4'], ['2X CASH', '$1K', '#CF415A']];
    const bxs = _w_LONG ? [CX - 520 * U, CX + 520 * U, CX + 1050 * U] : [CX - 300 * U, CX + 300 * U, CX + 760 * U];
    btns.forEach((b, i) => {
      const X = bxs[i] ?? CX + (i - 1) * 520 * U, Z = ZF * 1.0, press = o.press === i, hgt = press ? 8 * U : 24 * U;
      _w_add(E, Z + 150 * U, c => {
        _w_rplat(c, E, pr, 950 + i, 'button', X, hgt, Z + 40 * U, 300 * U, 300 * U, hgt, b[2], true);
        if (press) { _w_ring(c, pr, X, hgt + 2, Z + 40 * U, 180 * U, 180 * U, 28); c.lineWidth = 8 * U; c.strokeStyle = rgba('#FFFFFF', .8); c.stroke(); }
        // floating price tag
        const p = pr(X, 640 * U + Math.sin(t * 2 + i) * 10 * U, Z + 40 * U), k = p[2];
        c.save(); c.translate(p[0], p[1]); c.scale(k, k);
        panel(c, -150 * U, -70 * U, 300 * U, 120 * U, E.c('#442786'), { lw: 4 * U, r: 30 * U }); rrect(c, -138 * U, -58 * U, 276 * U, 96 * U, 24 * U); _w_dash(c, 2.4 * U, '#8362BB', 9 * U);
        _w_label(c, b[0], 0, -34 * U, 260 * U, 40 * U, '#FFFFFF', 0, TITLE); _w_label(c, b[1], 0, 14 * U, 220 * U, 52 * U, '#34CF73', 7 * U, TITLE);
        c.restore();
      });
    });
    // walls, built piece by piece
    const WZ = ZF * 2.85, cols = 10, rows = 5, bw = (PX1 - PX0 - 200 * U) / cols, bh = 170 * U, N = cols * rows + 2 * 3 * rows;
    let idx = 0;
    const piece = (key, x0, y0, z0, w, h, d, col, fr) => {
      const a0 = idx++ / N * .82, a = clamp((build - a0) / .07);
      if (a <= 0) return;
      const drop = (1 - easeOut(a)) * 420 * U;
      _w_add(E, z0 + d / 2, c => _w_bblock(c, E, pr, key, x0, y0 + drop, z0, w, h, d, col, { alpha: Math.min(1, a * 1.5), studs: y0 + h >= rows * bh - 1 ? 3 : 0, front: fr, brkOrder: _w_h(key, 5) * .8 }));
    };
    const winF = (c, fw, fh, l) => { c.beginPath(); c.roundRect(fw * .18, fh * .2, fw * .64, fh * .62, [fw * .32, fw * .32, 3 * U, 3 * U]); c.fillStyle = lit ? '#CFB14D' : E.c('#7DABCF'); c.fill(); c.lineWidth = l * .8; c.strokeStyle = INK; c.stroke(); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(fw * .26, fh * .4, fw * .1, fh * .34); };
    const quiltC = ['#CF919D', '#91B2CF', '#CFB978', '#DDF5D4', '#E9DBFF', '#CCA97A'];
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < cols; i++) {
        const win = r >= 1 && r <= 3 && (i % 3 === 1);
        piece(500 + r * cols + i, PX0 + 100 * U + i * bw, r * bh, WZ, bw, bh, 90 * U, quiltC[(r * 2 + i * 3) % 6], win ? winF : null);
      }
      for (const sd of [0, 1]) for (let j = 0; j < 3; j++) {
        const sx = sd ? PX1 - 190 * U : PX0 + 100 * U, sz = WZ - (j + 1) * 420 * U;
        piece(700 + sd * 50 + r * 3 + j, sx, r * bh, sz, 90 * U, bh, 420 * U, quiltC[(r * 2 + j * 3 + sd) % 6]);
      }
    }
    // roof beam + sign
    const ra = clamp((build - .84) / .08);
    if (ra > 0) _w_add(E, WZ - 10 * U, c => _w_bblock(c, E, pr, 800, PX0 + 60 * U, rows * bh + (1 - easeOut(ra)) * 300 * U, WZ - 40 * U, PX1 - PX0 - 120 * U, 90 * U, 170 * U, '#ED85AF', { alpha: ra, studs: 14 }));
    const sa = clamp((build - .92) / .08);
    if (sa > 0) _w_add(E, WZ - 20 * U, c => { const s = backOut(sa); _w_block(c, pr, CX - 420 * U * s, rows * bh + 90 * U, WZ - 60 * U, 840 * U * s, 200 * U * s, 40 * U, E.c('#5C2AAD'), { stitch: false, front: (cc, fw, fh, l) => { rrect(cc, fw * .03, fh * .1, fw * .94, fh * .8, fh * .3); _w_dash(cc, l * .55, '#E9DBFF', l * 2.2); _w_label(cc, o.title || 'MY TYCOON', fw / 2, fh * .55, fw * .66, fh * .6, '#F0DA6C', l, LUCKY); for (const sx of [.1, .9]) _w_pstar(cc, fw * sx, fh * .5, fh * .26, l * .8); } }); });
    // background: neighbour plots, trees, skyline
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const Zn = ZF * (4.2 + _w_h(k, 101)), Xn = CX + k * 1700 * U * Zn / ZF * .4;
      _w_add(E, Zn, c => _w_building(c, pr, Xn, Zn, 900 * U, (600 + _w_h(k, 102) * 700) * U, 600 * U, k + 20, { kind: _w_h(k, 103) < .5 ? 'house' : 'tower', haze: T.hk * .8, hazeCol: T.haze, c: E.c, lit: lit * .8, detail: 1 }));
    }
    { const Zb = ZF * 3.6, [xa, xb] = _w_xr(E.V, Zb, .1), sp = 520 * U;
      for (let k = Math.floor(xa / sp); k <= xb / sp; k++) { const X = k * sp + _w_h(k, 104) * sp * .4; if (X > PX0 - 100 * U && X < PX1 + 100 * U) continue; _w_add(E, Zb, c => _w_tree(c, pr, X, Zb, 320 * U, k, { kind: _w_h(k, 105) < .6 ? 'ball' : 'block', c: E.c, t })); } }
    { const Z0 = ZF * 8, [xa, xb] = _w_xr(E.V, Z0, .15), sp = 900 * U, hk = T.hk + .12;
      for (let k = Math.floor(xa / sp); k <= xb / sp; k++) { const X = k * sp, hh = (1000 + _w_h(k, 106) * 2400) * U, col = _w_CANDY[((k % 5) + 5) % 5];
        if (_w_h(k, 107) < .5) _w_add(E, Z0, c => _w_spool(c, pr, X, Z0, 260 * U, 0, hh * .8, mixc(E.c(col), T.haze, hk), { wood: mixc(E.c(_w_WOOD), T.haze, hk), lw: 3.4 * U, n: 16 }));
        else _w_add(E, Z0, c => _w_building(c, pr, X, Z0, 700 * U, hh, 500 * U, k, { kind: 'tower', haze: hk, hazeCol: T.haze, detail: 1, lit: lit * .8, c: E.c, lw: 3.4 * U })); } }
    if (o.fg !== false) _w_addFg(E, ZF / 1.5, c => { const p = (X, Y, Z) => _w_P(E.V, X, Y, Z), ex = _w_edgeX(E.V, 1.5, 1, 40 * U); _w_bblock(c, E, p, 901, ex, 0, ZF / 1.5, 300 * U, 170 * U, 140 * U, '#F0DA6C', { studs: 3, gloss: true, front: (cc, fw, fh, l) => _w_label(cc, '$', fw / 2, fh * .55, fw * .5, fh * .6, '#FFFFFF', l, LUCKY) }); });
    const spots = _w_spots(FLOOR);
    btns.forEach((b, i) => { spots['btn' + i] = [bxs[i] ?? CX + (i - 1) * 520 * U, FLOOR - 24 * U]; });
    spots.board = [bX + 300 * U, FLOOR];
    return _w_finish(E, spots);
  };
  // a conveyor item
  function _w_item(ctx, pr, kind, X, Y, Z, i) {
    if (kind === 'pizza') { _w_prism(ctx, pr, X, Z, 70 * U, Y, Y + 18 * U, 16, '#C0780C', { top: '#CFA53C', topFn: (c, tp) => { for (let m = 0; m < 4; m++) { const a = m * 1.6 + i, p = pr(X + Math.cos(a) * 35 * U, Y + 19 * U, Z + Math.sin(a) * 30 * U); ellipse(c, p[0], p[1], 9 * U * p[2], 5 * U * p[2]); c.fillStyle = '#C01A0C'; c.fill(); } } }); return; }
    if (kind === 'gem') { const p = pr(X, Y + 55 * U, Z), k = p[2], s = 50 * U * k; ctx.beginPath(); ctx.moveTo(p[0], p[1] - s); ctx.lineTo(p[0] + s * .8, p[1] - s * .2); ctx.lineTo(p[0], p[1] + s); ctx.lineTo(p[0] - s * .8, p[1] - s * .2); ctx.closePath(); ctx.fillStyle = ['#08ACBF', '#CF1C6E', '#6730CF'][i % 3]; ctx.fill(); ctx.lineWidth = 3.4 * U * Math.pow(k, .45); ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(p[0] - s * .3, p[1] - s * .5); ctx.lineTo(p[0], p[1] - s * .8); ctx.lineTo(p[0], p[1] - s * .2); ctx.fill(); return; }
    // sewing factory goods: 'bobbin' (a small thread spool), 'roll' (a rolled bolt of fabric); 'box' alternates both
    const k2 = kind === 'box' ? (i % 2 ? 'roll' : 'bobbin') : kind;
    if (k2 === 'roll') {
      const p = pr(X, Y + 40 * U, Z), k = p[2], rw = 70 * U * k, rr = 40 * U * k, lw = 3.6 * U * Math.pow(k, .45), col = _w_CANDY[(i * 2 + 1) % 5];
      ctx.save(); ctx.lineJoin = 'round';
      rrect(ctx, p[0] - rw, p[1] - rr, rw * 2, rr * 2, rr); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); for (let m = -1; m <= 1; m++) { ctx.moveTo(p[0] + m * rw * .45 - rr * .2, p[1] - rr); ctx.lineTo(p[0] + m * rw * .45 + rr * .2, p[1] + rr); } ctx.lineWidth = lw * 1.4; ctx.strokeStyle = _w_CREAM; ctx.stroke();
      ellipse(ctx, p[0] + rw - rr * .3, p[1], rr * .45, rr); ctx.fillStyle = lighten(col, .25); ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
      ellipse(ctx, p[0] + rw - rr * .3, p[1], rr * .18, rr * .4); ctx.lineWidth = lw * .5; ctx.stroke();
      ctx.restore(); return;
    }
    if (k2 === 'bobbin') { _w_spool(ctx, pr, X, Z, 34 * U, Y, 90 * U, _w_CANDY[(i * 2) % 5], { n: 14, lw: 3.6 * U, lines: 4 }); return; }
    _w_block(ctx, pr, X - 45 * U, Y, Z - 45 * U, 90 * U, 90 * U, 90 * U, ['#AC6020', '#FFC62E', '#CF590C'][i % 3], { lw: 3.6 * U, front: (c, fw, fh, l) => { c.fillStyle = 'rgba(42,31,36,.25)'; c.fillRect(fw * .42, 0, fw * .16, fh); } });
  }

  // ---------- hatchArena ----------
  // SETS.hatchArena(ctx, cam, t, o)  o: { time ('night' = cosmic), egg (colour), glow 0..1, wobble 0..1, crack 0..1, timer (seconds or text), crowd (n | opts),
  //   eggs [colours on the side pedestals], title, break, glitch, sky, fg }
  //   spots: c, l, r, ll, rr, egg (in front of the big egg)
  SETS.hatchArena = function (ctx, cam, t, o = {}) {
    const E = _w_env(ctx, cam, t, o), T = E.T, pr = E.pr, ZF = _w_ZF; o = E.o;
    const cosmic = T.name === 'night', lit = E.night;
    _w_sky(ctx, E, cosmic ? { top: '#0B0826', mid: '#19045A', bot: '#350C86', stars: 1 } : {});
    ctx.save(); SCREEN(ctx);
    if (cosmic) { _w_ground(ctx, E, '#190966'); _w_ggrid(ctx, E, 220 * U, ZF * .4, ZF * 8, '#4830CF', .45, 0, { under: '#190966', dash: 16 * U }); }
    else _w_felt(ctx, E, E.c(_w_MINT), { alt: E.c('#5AB842'), thread: E.c('#E6FFD6') });
    ctx.restore();
    // arena stage
    const AZ = ZF * 1.75;
    _w_add(E, ZF * 2.9, c => {
      _w_prism(c, pr, CX, AZ, 1700 * U, -10 * U, 30 * U, 48, E.c(cosmic ? '#5B3CD0' : '#8559EB'), { rz: 1350 * U, top: E.c(cosmic ? '#3A22A0' : '#A27EE0') });
      for (const k of [.3, .55, .8, .95]) { _w_ring(c, pr, CX, 31 * U, AZ, 1700 * U * k, 1350 * U * k, 48); _w_dash(c, 5 * U * E.V.z, rgba(cosmic ? '#B9A8FF' : '#F1E8FF', .85), 20 * U * E.V.z); }
      _w_ring(c, pr, CX, 31 * U, AZ, 1700 * U * .3, 1350 * U * .3, 48); c.fillStyle = rgba(cosmic ? '#FF7BE0' : '#FF9FE6', .35 + .15 * Math.sin(t * 3)); c.fill();
    });
    // backdrop arch
    const BZ = ZF * 3.3;
    _w_add(E, BZ, c => {
      for (const sd of [-1, 1]) _w_spool(c, pr, CX + sd * 900 * U, BZ + 130 * U, 110 * U, 0, 1200 * U, E.c(cosmic ? '#4124BB' : '#ED85AF'), { n: 20, wood: E.c(cosmic ? '#8362BB' : _w_WOOD) });
      _w_block(c, pr, CX - 1080 * U, 1200 * U, BZ - 20 * U, 2160 * U, 300 * U, 300 * U, E.c(cosmic ? '#200E84' : '#6238BB'), { studs: 16, stitch: false, front: (cc, fw, fh, l) => { rrect(cc, fw * .02, fh * .1, fw * .96, fh * .8, fh * .25); _w_dash(cc, l * .6, cosmic ? '#8472CF' : '#E9DBFF', l * 2.4); for (const sx of [.08, .92]) _w_pstar(cc, fw * sx, fh * .5, fh * .26, l * .8); cc.save(); if (lit) { cc.shadowColor = '#CF6CBA'; cc.shadowBlur = 24 * U; } _w_label(cc, o.title || 'EGG HATCH', fw / 2, fh * .55, fw * .7, fh * .62, '#F0DA6C', l * 1.2, LUCKY); cc.restore(); } });
      _w_bunting(c, pr, [CX - 1000 * U, 1190 * U, BZ - 30 * U], [CX + 1000 * U, 1190 * U, BZ - 30 * U], 13, { sag: 150 * U, size: 100 * U, t, seed: 2 });
    });
    // crystals behind
    for (let i = -5; i <= 5; i++) {
      const Zc = ZF * (3.8 + _w_h(i, 111) * 2), Xc = CX + i * 600 * U * Zc / ZF * .35;
      if (_w_h(i, 112) < .45) continue;
      _w_add(E, Zc, c => _w_crystals(c, pr, Xc, Zc, (200 + _w_h(i, 113) * 300) * U, i, cosmic));
    }
    // floating islands
    for (let k = -2; k <= 2; k++) { if (_w_h(k, E.seed + 120) > .6) continue; const Zi = ZF * (6 + _w_h(k, 121) * 3), Xi = CX + k * 1500 * U * Zi / ZF * .3, Yi = (1500 + _w_h(k, 122) * 1500) * U + Math.sin(t * .7 + k) * 40 * U; _w_add(E, Zi, c => _w_island(c, pr, Xi, Yi, Zi, 650 * U, k + 31, { c: x => mixc(E.c(x), cosmic ? '#350C86' : T.haze, .3), grass: cosmic ? '#4830CF' : undefined, t })); }
    // bleachers + crowd
    const BlZ = ZF * 2.75;
    _w_add(E, BlZ + 300 * U, c => { for (let s = 0; s < 3; s++) _w_block(c, pr, CX - 1700 * U, 0, BlZ + s * 260 * U, 3400 * U, 120 * U * (s + 1), 260 * U, E.c(cosmic ? ['#3118A3', '#2A1497', '#25118C'][s] : ['#FFE6EC', '#E6F2FF', '#CFBD88'][s]), { lw: 3.6 * U }); });
    // rope barrier
    _w_add(E, ZF * 2.45, c => {
      const Zr = ZF * 2.45, xs = []; for (let i = -6; i <= 6; i++) xs.push(CX + i * 280 * U);
      for (const X of xs) { _w_block(c, pr, X - 14 * U, 0, Zr, 28 * U, 200 * U, 28 * U, E.c(_w_WOOD), { lw: 3.4 * U }); const q = pr(X, 215 * U, Zr); _w_button2(c, q[0], q[1], 22 * U * q[2], E.c(_w_GOLD), 3 * U * Math.pow(q[2], .45)); }
      c.beginPath(); for (let i = 0; i < xs.length - 1; i++) { const a = pr(xs[i], 185 * U, Zr), b = pr(xs[i + 1], 185 * U, Zr), m = pr((xs[i] + xs[i + 1]) / 2, 130 * U, Zr); c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0], m[1], b[0], b[1]); }
      c.lineWidth = 14 * U * pr(CX, 0, Zr)[2]; c.strokeStyle = INK; c.stroke(); c.lineWidth = 8 * U * pr(CX, 0, Zr)[2]; c.strokeStyle = '#CF415A'; c.stroke(); c.lineWidth = 3 * U * pr(CX, 0, Zr)[2]; c.setLineDash([10 * U, 9 * U]); c.strokeStyle = '#FFF6E0'; c.stroke(); c.setLineDash([]);
    });
    if (o.crowd) {
      const co = typeof o.crowd === 'number' ? { n: o.crowd } : o.crowd;
      for (let s = 0; s < 3; s++) _w_add(E, BlZ + s * 260 * U + 130 * U - 1, c => _w_crowd3(c, E, Object.assign({ X0: CX - 1650 * U, X1: CX + 1650 * U, Z0: BlZ + s * 260 * U + 60 * U, Z1: BlZ + s * 260 * U + 200 * U, y: 120 * U * (s + 1), mood: 'cheer', scale: .55, seed: 40 + s }, co, { n: Math.round((co.n || 60) / 3) })));
    }
    // timer pillar
    const tX = CX + (_w_LONG ? 1150 : 760) * U, tZ = ZF * 2.1;
    const tm = typeof o.timer === 'string' ? o.timer : (s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`)(Math.max(0, o.timer ?? 30 - t));
    _w_add(E, tZ, c => {
      _w_block(c, pr, tX - 120 * U, 0, tZ, 240 * U, 1000 * U, 240 * U, E.c(cosmic ? '#281394' : '#7D56C0'), { gloss: true, studs: 2 });
      _w_block(c, pr, tX - 210 * U, 700 * U, tZ - 40 * U, 420 * U, 220 * U, 60 * U, '#1B1730', { front: (cc, fw, fh, l) => { cc.fillStyle = '#0B0910'; rrect(cc, fw * .07, fh * .14, fw * .86, fh * .72, fh * .1); cc.fill(); cc.save(); cc.shadowColor = '#CF0B2C'; cc.shadowBlur = 16 * U; _w_label(cc, tm, fw / 2, fh * .53, fw * .76, fh * .56, '#CF0B2C', 0, TITLE); cc.restore(); } });
    });
    // side pedestals with eggs
    const eggs = o.eggs || ['#62BB80', '#CF9C45', '#CF73A1', '#517FCF'];
    const peds = [[-1, .85], [1, .85], [-1, 1.45], [1, 1.45]];
    peds.forEach(([sd, k], i) => {
      const X = CX + sd * (_w_LONG ? 820 : 600) * U * k, Z = ZF * (1.4 + (k - .85) * 1.1);
      _w_add(E, Z, c => { _w_pedestal(c, E, pr, X, Z, 140 * U, 260 * U, cosmic); const p = pr(X, 260 * U, Z); _w_egg(c, p[0], p[1], 190 * U * p[2], 250 * U * p[2], eggs[i % eggs.length], { t, seed: i + 2, glow: .3 * lit, lw: 4 * U * Math.pow(p[2], .45) }); });
    });
    // big egg
    const EZ = ZF * 2.0;
    _w_add(E, EZ, c => {
      _w_pedestal(c, E, pr, CX, EZ, 330 * U, 420 * U, cosmic);
      const p = pr(CX, 420 * U, EZ), k = p[2];
      if (o.egg !== false) _w_egg(c, p[0], p[1], 470 * U * k, 620 * U * k, o.egg || '#41ABCF', { t, seed: 1, glow: o.glow ?? .5, wobble: o.wobble || 0, crack: o.crack || 0, rays: true, lw: 5 * U * Math.pow(k, .45) });
    });
    if (o.fg !== false) _w_addFg(E, ZF / 1.55, c => { const p = (X, Y, Z) => _w_P(E.V, X, Y, Z), ex = _w_edgeX(E.V, 1.55, -1, 100 * U); _w_crystals(c, p, ex - 130 * U, ZF / 1.55, 250 * U, 7, cosmic); });
    return _w_finish(E, _w_spots(FLOOR, { egg: [CX, FLOOR] }));
  };
  function _w_pedestal(ctx, E, pr, X, Z, r, h, cosmic) {
    _w_shadow(ctx, pr, X, Z, r * 1.3, r * 1.1, .15);
    // a thread-spool pedestal: wooden flanges, a wound body, a gold button on top
    _w_prism(ctx, pr, X, Z, r * 1.15, 0, h * .18, 24, E.c(cosmic ? '#4229B6' : _w_WOOD), { top: E.c(cosmic ? '#5A42C0' : '#C8A266') });
    const th = E.c(cosmic ? '#3118A3' : '#CF919D'), B = _w_prism(ctx, pr, X, Z, r * .8, h * .18, h * .85, 24, th, { top: th });
    ctx.beginPath(); for (let i = 1; i < 6; i++) { const Y = h * (.18 + .67 * i / 6); for (let m = 0; m <= 12; m++) { const a = Math.PI + m / 12 * Math.PI, q = pr(X + Math.cos(a) * r * .8, Y, Z + Math.sin(a) * r * .8); m ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } } ctx.lineWidth = Math.max(.8, B.lw * .4); ctx.strokeStyle = darken(th, .14); ctx.stroke();
    _w_prism(ctx, pr, X, Z, r * 1.05, h * .85, h, 24, E.c(_w_GOLD), { top: E.c('#F0DA6C') });
  }
  function _w_crystals(ctx, pr, X, Z, s, seed, cosmic) {
    const cols = cosmic ? ['#9D76CF', '#41ABCF', '#CF65AE'] : ['#8F76CF', '#41ABCF', '#CF65AE'];
    const p = pr(X, 0, Z), k = p[2];
    ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(k, k); ctx.lineJoin = 'round'; ctx.lineWidth = _w_LW * Math.pow(k, .45) / k;
    for (let i = 0; i < 4; i++) {
      const a = (i - 1.5) * .32 + (_w_h(seed, i) - .5) * .2, hgt = s * (.45 + _w_h(seed + i, 2) * .45) * (i === 1 || i === 2 ? 1.25 : .9), w = s * .34;
      ctx.save(); ctx.translate((i - 1.5) * w * .62, 0); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2, -hgt * .72); ctx.lineTo(-w * .1, -hgt); ctx.lineTo(w * .2, -hgt * .96); ctx.lineTo(w / 2, -hgt * .7); ctx.lineTo(w / 2, 0); ctx.closePath();
      ctx.fillStyle = cols[(seed + i) % 3]; ctx.fill(); ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.moveTo(-w * .3, -hgt * .1); ctx.lineTo(-w * .3, -hgt * .7); ctx.lineTo(-w * .05, -hgt * .85); ctx.lineTo(-w * .05, -hgt * .1); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  // an egg standing at (x, y) (bottom), w x h px. o: { t, seed, glow, wobble, crack, rays, lw, pattern }
  function _w_egg(ctx, x, y, w, h, col, o = {}) {
    const t = o.t || 0, gl = o.glow || 0, lw = o.lw ?? 5 * U;
    if (gl > 0) {
      const cy = y - h * .5;
      if (o.rays) { ctx.save(); ctx.translate(x, cy); ctx.rotate(t * .4); ctx.fillStyle = rgba(lighten(col, .5), .22 * gl); for (let i = 0; i < 10; i++) { ctx.rotate(TAU / 10); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(h * 1.6, -h * .16); ctx.lineTo(h * 1.6, h * .16); ctx.fill(); } ctx.restore(); }
      const g = ctx.createRadialGradient(x, cy, h * .2, x, cy, h * 1.1); g.addColorStop(0, rgba(lighten(col, .6), .7 * gl)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g; ctx.fillRect(x - h * 1.2, cy - h * 1.2, h * 2.4, h * 2.4);
    }
    ctx.save(); ctx.translate(x, y);
    if (o.wobble) ctx.rotate(Math.sin(t * 22) * .09 * o.wobble);
    const egg = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(w * .56, 0, w * .56, -h * .62, 0, -h); ctx.bezierCurveTo(-w * .56, -h * .62, -w * .56, 0, 0, 0); ctx.closePath(); };
    egg();
    const g = ctx.createLinearGradient(-w / 2, -h, w / 2, 0); g.addColorStop(0, lighten(col, .35)); g.addColorStop(.6, col); g.addColorStop(1, darken(col, .18));
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); egg(); ctx.clip();
    // pattern: zigzag band + spots
    ctx.fillStyle = lighten(col, .55); ctx.beginPath(); ctx.moveTo(-w, -h * .52);
    for (let i = 0; i <= 8; i++) ctx.lineTo(-w / 2 + i * w / 8, -h * (i % 2 ? .6 : .5)); ctx.lineTo(w, -h * .5); ctx.lineTo(w, -h * .4);
    for (let i = 8; i >= 0; i--) ctx.lineTo(-w / 2 + i * w / 8, -h * (i % 2 ? .48 : .38)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = darken(col, .12); for (let i = 0; i < 5; i++) { circle(ctx, (_w_h(o.seed || 1, i) - .5) * w * .7, -h * (.1 + _w_h(o.seed || 1, i + 9) * .25 + (i % 2) * .5), w * (.05 + .04 * _w_h(i, 3))); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ellipse(ctx, -w * .2, -h * .72, w * .1, h * .12, -.4); ctx.fill();
    ctx.restore();
    egg(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
    if (o.crack > 0) {
      const r = rng((o.seed || 1) * 4.1); ctx.beginPath(); let px = -w * .3, py = -h * .55; ctx.moveTo(px, py);
      const n = Math.round(2 + o.crack * 8); for (let i = 0; i < n; i++) { px += w * .08; py += (i % 2 ? -1 : 1) * h * .06 * (.6 + r()); ctx.lineTo(px, py); }
      ctx.lineWidth = lw * 1.1; ctx.stroke();
    }
    ctx.restore();
  }
  // WORLDKIT.egg(ctx, x, y, w, h, col, {t, seed, glow, wobble, crack, rays, lw}): patterned egg standing at (x, y)
  WORLDKIT.egg = (ctx, x, y, w, h, col, o) => _w_egg(ctx, x, y, w, h, col, o);

  // ---------- voidServer ----------
  // SETS.voidServer(ctx, cam, t, o)  o: { lonely (true = only the baseplate in the void), glow 0..1, sign (text, default 'SERVER EMPTY'), players (number, 0),
  //   glitch, break, sky, fg }   spots: c, l, r, ll, rr (on the baseplate)
  SETS.voidServer = function (ctx, cam, t, o = {}) {
    const E = _w_env(ctx, cam, t, o), pr = E.pr, ZF = _w_ZF; o = E.o;
    E.T = Object.assign({}, E.T, { tint: '#24168A', tk: .28, name: 'void', haze: '#3A2A9A', hk: .3 });
    E.c = col => _w_tc(E.T, col);
    _w_sky(ctx, E, { top: '#05031A', mid: '#170C4A', bot: '#3E2496', below: '#08051E', stars: .35, sun: false, clouds: 0 });
    const lonely = !!o.lonely, glow = o.glow ?? (lonely ? 0 : .8);
    ctx.save(); SCREEN(ctx);
    _w_ggrid(ctx, E, 260 * U, ZF * .3, ZF * 12, '#3824CF', .32, -500 * U, { lw: 1.8, under: '#0E0A24', dash: 18 * U });   // faint stitched grid
    if (glow > 0) { const p = _w_P(E.V, CX, 200 * U, ZF * 1.3), r = 1200 * U * p[2]; const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); g.addColorStop(0, rgba('#4D24CF', .38 * glow)); g.addColorStop(.5, rgba('#0DA7CF', .1 * glow)); g.addColorStop(1, 'rgba(60,40,140,0)'); ctx.fillStyle = g; ctx.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); }
    ctx.restore();
    // baseplate
    // baseplate: a dusky felt slab with button studs, a stitched hem and a faded Patch star sewn on the front
    _w_add(E, ZF * 1.35, c => _w_bblock(c, E, pr, 1, CX - 760 * U, -70 * U, ZF * .8, 1520 * U, 70 * U, 1100 * U, '#4A36B8', { top: E.c('#5E5AD6'), studs: 19, lw: 4.6 * U, studR: .26, thread: '#C8B8FF',
      front: (cc, fw, fh, l) => { cc.save(); cc.globalAlpha = .75; _w_pstar(cc, fw * .5, fh * .5, fh * .34, l * .7, { col: '#AD8717' }); cc.restore(); } }));
    if (!lonely) {
      // a dead spawn pad, flickering
      const fl = _w_h(Math.floor(t * 8), 3) < .25 ? .3 : 1;
      _w_add(E, ZF * 1.4, c => { c.globalAlpha = fl; _w_pad(c, pr, CX + 380 * U, ZF * 1.4, 260 * U, { h: 30 * U, t: 0, ring: '#5A44C8', top: E.c('#8C78F0'), col: E.c('#6A54D8') }); c.globalAlpha = 1; });
      // floating debris
      for (let i = 0; i < 18; i++) {
        const Z = ZF * (1.2 + _w_h(i, 131) * 6), [xa, xb] = _w_xr(E.V, Z, -.05), X = lerp(xa, xb, (i % 2 ? .55 : 0) + _w_h(i, 132) * .45), Y = (-300 + _w_h(i, 133) * 1600) * U * Z / ZF * .5 + Math.sin(t * .6 + i) * 40 * U, s = (60 + _w_h(i, 134) * 160) * U;
        const col = ['#6A54D8', '#4A38A8', '#8E6BFF', '#3FD0FF', '#B06CFF'][i % 5];
        _w_add(E, Z, c => _w_block(c, pr, X, Y, Z, s, s, s, E.c(col), { rot: [t * .2 + i, t * .13 + i * 2, i], lw: 3.6 * U, studs: s > 120 * U ? 2 : 0 }));
      }
      // sign
      _w_add(E, ZF * 3, c => { const p = pr(CX, 1300 * U + Math.sin(t) * 20 * U, ZF * 2.6), k = p[2] * 1.4; c.save(); c.translate(p[0], p[1]); c.scale(k, k); c.globalAlpha = _w_h(Math.floor(t * 6), 9) < .15 ? .4 : .95; panel(c, -420 * U, -110 * U, 840 * U, 220 * U, '#1B1638', { lw: 5 * U, r: 60 * U, ink: '#4D24CF' }); rrect(c, -400 * U, -90 * U, 800 * U, 180 * U, 48 * U); _w_dash(c, 3 * U, rgba('#8A74CF', .7), 12 * U); _w_label(c, o.sign || 'SERVER EMPTY', 0, -24 * U, 740 * U, 84 * U, '#8A74CF', 0, TITLE); _w_label(c, 'PLAYERS: ' + (o.players ?? 0), 0, 60 * U, 600 * U, 50 * U, '#0DA7CF', 0, TITLE); c.restore(); });
    }
    if (o.fg !== false && !lonely) _w_addFg(E, ZF / 1.6, c => { const p = (X, Y, Z) => _w_P(E.V, X, Y, Z), ex = _w_edgeX(E.V, 1.6, 1, 60 * U); _w_block(c, p, ex, 400 * U + Math.sin(t * .5) * 30 * U, ZF / 1.6, 220 * U, 220 * U, 220 * U, E.c('#4A38A8'), { rot: [t * .15, .5, .3] }); });
    return _w_finish(E, _w_spots(FLOOR));
  };

  // ---------- skyIsland ----------
  // SETS.skyIsland(ctx, cam, t, o)  o: { time, flag (bool), rays 0..1 (sun god rays), break, glitch, sky, fg }
  //   spots: c, l, r, ll, rr (island top), edge (front lip)
  SETS.skyIsland = function (ctx, cam, t, o = {}) {
    const E = _w_env(ctx, cam, t, o), T = E.T, pr = E.pr, ZF = _w_ZF; o = E.o;
    _w_sky(ctx, E, { rays: o.rays ?? (T.name === 'night' ? 0 : .35), cloudLo: .02, cloudHi: .7, bot: mixc(T.bot, '#FFFFFF', .05) });
    // sea of clouds far below
    const cy = -1600 * U;
    ctx.save(); SCREEN(ctx);
    _w_ground(ctx, E, mixc(T.cloud, T.mid, .55), { y: cy, haze: mixc(T.cloud, T.bot, .8), near: mixc(T.cloud, T.mid, .35), line: false });
    for (let j = 0; j < 9; j++) {
      const Z = ZF * (1.2 + j * j * .35 + j * .4), [xa, xb] = _w_xr(E.V, Z, .2), sp = 700 * U * (1 + j * .3);
      for (let X = Math.floor(xa / sp) * sp; X < xb; X += sp) {
        const p = pr(X + _w_h(X, j) * sp * .5 + t * 20 * U, cy, Z); if (p[2] < .02) continue;
        WORLDKIT.cloud(ctx, p[0], p[1], 260 * U * p[2] * (1 + _w_h(X, j + 1)), Math.round(X / sp) * 13 + j, { col: mixc(T.cloud, T.bot, .3), sh: T.cloudSh, lw: Math.max(1, 3 * U * Math.pow(p[2], .45)) });
      }
    }
    ctx.restore();
    // the island
    const IZ = ZF * .9, ID = 1150 * U, IW = 2500 * U;
    _w_add(E, IZ + ID / 2, c => {
      const g = E.c('#62CC58'), dirt = E.c('#E8955A'), stone = E.c('#9A8CD8');
      // underside steps
      let w = IW, d = ID, y = -130 * U;
      for (let i = 0; i < 4; i++) { const h = (150 + i * 30) * U; w *= .78; d *= .8; y -= h; _w_bblock(c, E, pr, 10 + i, CX - w / 2 + (i % 2 ? 60 : -40) * U, y, IZ + (ID - d) / 2, w, h, d, i > 1 ? stone : dirt, { lw: 4.6 * U }); }
      _w_bblock(c, E, pr, 1, CX - IW / 2, -130 * U, IZ, IW, 130 * U, ID, dirt, { top: g, studs: 26, studR: .25, stitch: false, front: (cc, fw, fh, l) => _w_scallopFelt(cc, fw, fh, l, g, .36), faceCols: [dirt, darken(dirt, .14), darken(dirt, .08), darken(dirt, .2), g, darken(dirt, .3)] });
      // waterfall off the right edge
      const a = pr(CX + IW * .32, -60 * U, IZ), b = pr(CX + IW * .32, -1100 * U, IZ), ww = 90 * U * a[2];
      const gg = c.createLinearGradient(0, a[1], 0, b[1]); gg.addColorStop(0, '#41AFCF'); gg.addColorStop(1, 'rgba(143,230,255,0)');
      c.fillStyle = gg; c.fillRect(a[0] - ww / 2, a[1], ww, b[1] - a[1]); c.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 4; i++) { const u = (t * 1.2 + i / 4) % 1; c.fillRect(a[0] - ww * .3 + (i % 2) * ww * .3, lerp(a[1], b[1], u), ww * .15, 40 * U * a[2]); }
    });
    // decor on the island
    const tx = _w_LONG ? 700 : 520;
    _w_add(E, IZ + ID * .85, c => _w_tree(c, pr, CX - tx * U, IZ + ID * .8, 300 * U, 3, { kind: 'block', c: E.c, t, leaf: '#5EB77C' }));
    _w_add(E, IZ + ID * .9, c => _w_tree(c, pr, CX + (tx + 80) * U, IZ + ID * .85, 260 * U, 8, { kind: 'ball', c: E.c, t, leaf: '#CA768D' }));
    // ribbon bunting strung between the two trees, behind the subjects
    _w_add(E, IZ + ID * .95, c => _w_bunting(c, pr, [CX - tx * U, 560 * U, IZ + ID * .8], [CX + (tx + 80) * U, 520 * U, IZ + ID * .85], 9, { sag: 110 * U, size: 80 * U, t, seed: 1 }));
    if (o.flag !== false) _w_add(E, IZ + ID * .75, c => _w_flag(c, pr, CX + 200 * U, 0, IZ + ID * .72, 520 * U, '#ED85AF', t, { pad: false, check: false }));
    _w_add(E, IZ + ID * .7, c => { _w_bblock(c, E, pr, 30, CX - 380 * U, 0, IZ + ID * .65, 170 * U, 170 * U, 170 * U, '#F0DA6C', { studs: 2, gloss: true }); _w_bblock(c, E, pr, 31, CX - 260 * U, 0, IZ + ID * .7, 120 * U, 120 * U, 120 * U, '#59B5EB', { studs: 2, gloss: true }); });
    // far islands
    for (let k = -4; k <= 4; k++) {
      if (_w_h(k, E.seed + 140) > .6) continue;
      const Zi = ZF * (2.5 + _w_h(k, 141) * 6), Xi = CX + k * 1300 * U * Zi / ZF * .35, Yi = (-600 + _w_h(k, 142) * 1800) * U + Math.sin(t * .6 + k) * 40 * U;
      _w_add(E, Zi, c => _w_island(c, pr, Xi, Yi, Zi, (600 + _w_h(k, 143) * 500) * U, k + 41, { c: x => mixc(E.c(x), T.haze, .25 * Zi / (ZF * 8)), t }));
    }
    if (o.fg !== false) {
      _w_addFg(E, ZF / 1.5, c => { const p = _w_P(E.V, _w_edgeX(E.V, 1.5, -1, -60 * U), -700 * U, ZF / 1.5); WORLDKIT.cloud(c, p[0], p[1], 200 * U * p[2], 5, { col: T.cloud, sh: T.cloudSh, lw: 4 * U }); const q = _w_P(E.V, _w_edgeX(E.V, 1.5, 1, -60 * U), -800 * U, ZF / 1.5); WORLDKIT.cloud(c, q[0], q[1], 230 * U * q[2], 9, { col: T.cloud, sh: T.cloudSh, lw: 4 * U }); });
    }
    return _w_finish(E, _w_spots(FLOOR, { edge: [CX, FLOOR + 40 * U] }));
  };

  // WORLDKIT._: the pseudo-3D internals (projection P, block, prism, building, tree ...) for advanced shots; Y0 = horizon, ZF = subject depth
  WORLDKIT._ = { P: _w_P, view: _w_view, block: _w_block, prism: _w_prism, ring: _w_ring, gpoly: _w_gpoly, building: _w_building, tree: _w_tree, island: _w_island, truss: _w_truss, pad: _w_pad, env: _w_env, sky: _w_sky, ground: _w_ground, grid: _w_ggrid, finish: _w_finish, add: _w_add, addFg: _w_addFg, bblock: _w_bblock, brkState: _w_brkState, debris: _w_debris, crowd3: _w_crowd3, shadow: _w_shadow, xr: _w_xr, kc: _w_kc, label: _w_label, spots: _w_spots, lamp: _w_lamp, Y0: _w_Y0, ZF: _w_ZF };
  WORLDKIT.Y0 = _w_Y0; WORLDKIT.ZF = _w_ZF;
  // WORLDKIT.groundY(p): layer y of the ground at parallax depth p (for placing 2D things on the world ground)
  WORLDKIT.groundY = p => _w_Y0 + _w_GF * p;
  // WORLDKIT.sky(ctx, cam, t, o): just the outdoor sky of the world sets (gradient, sun/moon, stars, o.sky hook, clouds)
  WORLDKIT.sky = (ctx, cam, t, o = {}) => _w_sky(ctx, _w_env(ctx, cam, t, o), o);
})();
