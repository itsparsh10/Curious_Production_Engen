// =====================================================================================
//  sets_v15.js · V15 storybook rooms: palettes, the room painter, shared drawing helpers.
//  Parts live in sets_v15_wall.js and sets_v15_floor.js (registered with PARTS.add, used from scene specs).
//
//  What V15 copies from the competitor (measured on .work/study/sets_ref, 425 labelled shots) and from preschool
//  animation colour practice, never their drawings:
//    - high-key pastel walls (value 85-95 %) with a quiet pattern; saturated colour is kept for small objects and
//      the cast, so faces pop (60-30-10: 60 % wall + floor, 30 % furniture, 10 % accents)
//    - a band on the lower wall (white tiles in a kitchen, wainscot in a living room) and a white trim line
//    - one big window with a cheerful view (sky, sun, clouds, trees, a picket fence, flowers)
//    - 3-6 back-wall objects that name the room, one signature furniture piece, a front piece over the legs
//    - soft light: a window glow on the wall, a darker ceiling edge, contact shadows, no stitches or sheen
//  A scene spec opts in with  "style": "v15", "palette": "<name>"  and may write colours as "@role" (see PALETTES).
// =====================================================================================
var V15 = window.V15 = window.V15 || {};
(function () {
  'use strict';
  const K = SETKIT;
  V15.LW = 3.6 * U; V15.LW2 = 2.5 * U; V15.LW3 = 1.8 * U;
  const LW = V15.LW, LW2 = V15.LW2;
  // ---------------------------------------------------------------- palettes (colour psychology per mood)
  // roles: wall wallDot band bandLine trim skirt floor floor2 wood woodDark cabinet fabric fabric2 accent accent2 accent3 metal glass
  V15.PALETTES = {
    sunny_kitchen: { mood: 'fresh, morning, safe (mint calms, butter yellow is cheerful, sky blue is trust)',
      wall: '#C6F0DC', wallDot: '#DDF8EA', band: '#FFFFFF', bandLine: '#D5E6EE', trim: '#FFFFFF', skirt: '#7CC7B0', floor: '#E9C9A0', floor2: '#DDB78A',
      wood: '#E3A867', woodDark: '#B97A3E', cabinet: '#5FA8E8', fabric: '#FFD45C', fabric2: '#FF8C7A', accent: '#FF5E6C', accent2: '#FFC93C', accent3: '#58C46B', metal: '#C9D3E0', glass: '#E4F4FB' },
    cozy_living: { mood: 'warm home hub, family, belonging (butter cream and coral are warm, cobalt and teal keep it fresh)',
      wall: '#FBE8B8', wallDot: '#F6DDA2', band: '#FFF7E4', bandLine: '#EBD9B4', trim: '#FFFFFF', skirt: '#C88A4E', floor: '#C98A52', floor2: '#B97A45',
      wood: '#B9773F', woodDark: '#8C5328', cabinet: '#F2EAD8', fabric: '#5C6FE8', fabric2: '#3FBFA6', accent: '#F27B6E', accent2: '#FFC93C', accent3: '#FF8FB1', metal: '#D8C8A8', glass: '#DFF1FB' },
    dreamy_bedroom: { mood: 'imagination, safety, play (lavender is gentle, peach is warm, sunshine yellow sparks joy)',
      wall: '#DCD3FF', wallDot: '#FFFFFF', band: '#F3EFFF', bandLine: '#D3C8F5', trim: '#FFFFFF', skirt: '#A897E8', floor: '#D9A877', floor2: '#C99566',
      wood: '#E0B07A', woodDark: '#B07A45', cabinet: '#FFFFFF', fabric: '#FFB59E', fabric2: '#8CCBFF', accent: '#FFD35C', accent2: '#FF7FA8', accent3: '#6ED3A6', metal: '#D6D9E6', glass: '#E8F3FF' },
    bright_school: { mood: 'learning, calm focus (sky blue and mint lower stress, red and yellow pick out the important things)',
      wall: '#C9E8FF', wallDot: '#DDF1FF', band: '#A8E3CC', bandLine: '#86CDB2', trim: '#FFFFFF', skirt: '#5DAA8C', floor: '#E2C08E', floor2: '#D4AF7C',
      wood: '#D49A5C', woodDark: '#A06A35', cabinet: '#FFFFFF', fabric: '#F2545B', fabric2: '#FFC93C', accent: '#F2545B', accent2: '#4C7BF0', accent3: '#58C46B', metal: '#C5CEDB', glass: '#E6F5FF' },
    playful_den: { mood: 'fun, mischief, jokes (peach and tangerine are energetic, teal and grape add surprise)',
      wall: '#FFD9BC', wallDot: '#FFE7D3', band: '#FFF3E6', bandLine: '#F2D2B8', trim: '#FFFFFF', skirt: '#E8956A', floor: '#B98458', floor2: '#A8744B',
      wood: '#C78549', woodDark: '#94592B', cabinet: '#FFF6EC', fabric: '#2EC4B6', fabric2: '#9B6BFF', accent: '#FF6B6B', accent2: '#FFC93C', accent3: '#4C9BF0', metal: '#D5D0D8', glass: '#E2F4FA' },
    secret_vault: { mood: 'mystery, value, a secret (plum and indigo hide, gold says treasure)',
      wall: '#7E6CC9', wallDot: '#8E7DD6', band: '#5E4DAA', bandLine: '#4C3D93', trim: '#FFD97A', skirt: '#3F3184', floor: '#4B3E8F', floor2: '#433683',
      wood: '#8A5A3B', woodDark: '#5E3A26', cabinet: '#5A4AA6', fabric: '#C3135A', fabric2: '#FFC94A', accent: '#FFC94A', accent2: '#FF5EA8', accent3: '#5CE1E6', metal: '#C8B8F0', glass: '#CFC4FF' },
    danger_alarm: { mood: 'alarm, danger, urgency (warm red raises the pulse; keep it for one beat)',
      wall: '#FFB3A7', wallDot: '#FFC6BC', band: '#FFE3DC', bandLine: '#F2BDB2', trim: '#FFFFFF', skirt: '#D9615A', floor: '#9C6A4F', floor2: '#8C5D44',
      wood: '#A96A45', woodDark: '#7A4A2F', cabinet: '#FFEDE8', fabric: '#E8424F', fabric2: '#FFC93C', accent: '#E8424F', accent2: '#FFC93C', accent3: '#2A2440', metal: '#D9C9C6', glass: '#FFE6E0' },
    sunset_treehouse: { mood: 'adventure, golden hour, friendship (rose-pink and honey wood are warm and nostalgic; pink keeps Mina\'s yellow readable)',
      wall: '#F6BCCB', wallDot: '#FFD3DD', band: '#E39A5E', bandLine: '#C98049', trim: '#FFF2DC', skirt: '#A9653A', floor: '#B87A48', floor2: '#A56B3E',
      wood: '#C9884E', woodDark: '#8F5730', cabinet: '#E8B07A', fabric: '#FF6F91', fabric2: '#5CC8FF', accent: '#FFE066', accent2: '#FF6F91', accent3: '#6ED3A6', metal: '#E2C9A8', glass: '#FFE7CF' },
    garden_day: { mood: 'outdoors, freedom, play (sky blue and grass green are the safest pair a child knows)',
      wall: '#9ED9FF', wallDot: '#BDE6FF', band: '#7ED957', bandLine: '#5FBF45', trim: '#FFFFFF', skirt: '#4FA83C', floor: '#86D45E', floor2: '#76C651',
      wood: '#C98B52', woodDark: '#965E30', cabinet: '#FFFFFF', fabric: '#FF6F91', fabric2: '#FFD45C', accent: '#FF5E6C', accent2: '#FFD45C', accent3: '#B794FF', metal: '#D0D6E0', glass: '#E6F6FF' },
    library_calm: { mood: 'quiet, curiosity, hiding (sage and honey wood are calm; a red book is the one loud thing)',
      wall: '#D6EBCF', wallDot: '#E4F2DE', band: '#B9824E', bandLine: '#9C6A3C', trim: '#FFF8EA', skirt: '#8C5A30', floor: '#C79A68', floor2: '#B98B5B',
      wood: '#B9824E', woodDark: '#86562D', cabinet: '#F5EBD8', fabric: '#E8584F', fabric2: '#4C7BF0', accent: '#E8584F', accent2: '#FFC93C', accent3: '#4C7BF0', metal: '#D2CCC0', glass: '#E7F3EA' },
    hallway_welcome: { mood: 'arrival, welcome, transition (soft aqua and cream invite; the door colour leads the eye)',
      wall: '#CFEFF0', wallDot: '#E0F6F6', band: '#FFFFFF', bandLine: '#D6E8E8', trim: '#FFFFFF', skirt: '#7FB8BC', floor: '#D8A878', floor2: '#C99868',
      wood: '#C98F58', woodDark: '#97602F', cabinet: '#FFFFFF', fabric: '#FF8A5C', fabric2: '#5C6FE8', accent: '#FF8A5C', accent2: '#FFC93C', accent3: '#FF7FA8', metal: '#CDD5DE', glass: '#E6F5FB' },
  };
  V15.pal = name => V15.PALETTES[name] || V15.PALETTES.cozy_living;
  V15._cur = V15.PALETTES.cozy_living;
  // resolve(spec): every string value '@role' (also inside back / mid / front / foreground items) becomes the palette colour
  V15.resolve = spec => {
    if (!spec || spec.style !== 'v15') return spec;
    const P = Object.assign({}, V15.pal(spec.palette), spec.colors || {});
    const walk = v => {
      if (typeof v === 'string' && v[0] === '@') { const k = v.slice(1); if (!P[k]) console.log('V15: unknown colour role ' + v + ' in ' + spec.id); return P[k] || '#FF00FF'; }
      if (Array.isArray(v)) return v.map(walk);
      if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = walk(v[k]); return o; }
      return v;
    };
    const out = walk(spec); out._pal = P;
    // measured: competitor frames median saturation 112 (OpenCV HSV, 1275 key frames); pastel V15 rooms alone read 93,
    // so rooms get a small lift unless the spec sets env itself (scorecard.py checks the result)
    if (!out.env) out.env = { sat: 1.12, contrast: 1.03, bright: 1 };
    return out;
  };
  V15.roles = () => Object.keys(V15.PALETTES.cozy_living).filter(k => k !== 'mood');

  // ---------------------------------------------------------------- drawing helpers (clean style: no stitches)
  // box with soft top light, an ink outline and an optional highlight strip
  V15.box = (c, x, y, w, h, col, o = {}) => {
    if (w <= 0 || h <= 0) return;
    panel(c, x, y, w, h, col, { r: o.r ?? 10 * U, lw: o.lw ?? LW, hi: o.hi ?? .07, lo: o.lo ?? .06, flat: o.flat });
    if (o.shine !== false && w > 30 * U && h > 30 * U) { c.save(); rrect(c, x, y, w, h, o.r ?? 10 * U); c.clip(); c.fillStyle = 'rgba(255,255,255,.22)'; rrect(c, x + w * .06, y + Math.min(h * .08, 10 * U), w * .34, Math.max(4 * U, Math.min(h * .07, 9 * U)), 99); c.fill(); c.restore(); }
  };
  V15.shadow = (c, x, y, rx, ry, a = .16) => K.shadow(c, x, y, rx, ry, a);
  V15.knob = (c, x, y, r, col = '#FFFFFF') => { circle(c, x, y, r); fillStroke(c, col, LW2); circle(c, x - r * .3, y - r * .3, r * .32); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill(); };
  // books standing on a line y between x0 and x1 (seeded heights and colours)
  V15.books = (c, x0, x1, y, maxH, seed = 1, cols) => {
    const r = rng(seed), C = cols || ['#E8584F', '#4C7BF0', '#FFC93C', '#58C46B', '#B07CFF', '#FF8FB1', '#2EC4B6'];
    let x = x0;
    while (x < x1 - 14 * U) {
      const bw = (16 + r() * 16) * U, bh = maxH * (.62 + r() * .38), lean = r() < .12 && x + bw * 2 < x1;
      c.save(); c.translate(x + bw / 2, y); if (lean) c.rotate(.18);
      V15.box(c, -bw / 2, -bh, bw, bh, C[Math.floor(r() * C.length)], { r: 3 * U, lw: LW2, shine: false });
      c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-bw / 2 + 3 * U, -bh * .78, bw - 6 * U, 3 * U); c.fillRect(-bw / 2 + 3 * U, -bh * .22, bw - 6 * U, 3 * U);
      c.restore(); x += bw + (lean ? 10 * U : 1 * U);
    }
  };
  // a leafy plant growing from (x, y) (pot top) with size s
  V15.leaves = (c, x, y, s, col = '#4DBA5C', t = 0, seed = 1, kind = 'round') => {
    const r = rng(seed), n = kind === 'tall' ? 7 : 6, dk = darken(col, .18);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / (n - 1) - .5) * (kind === 'tall' ? 1.5 : 2.2) + Math.sin(t * 1.2 + i) * .03;
      const L = s * (kind === 'tall' ? (.75 + r() * .35) : (.5 + r() * .3)), ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
      c.beginPath(); c.moveTo(x, y);
      const nx = -Math.sin(a), ny = Math.cos(a), wd = s * (kind === 'tall' ? .13 : .2);
      c.quadraticCurveTo((x + ex) / 2 + nx * wd, (y + ey) / 2 + ny * wd, ex, ey);
      c.quadraticCurveTo((x + ex) / 2 - nx * wd, (y + ey) / 2 - ny * wd, x, y);
      fillStroke(c, i % 2 ? col : lighten(col, .1), LW2);
      seg(c, x, y, (x + ex * 2) / 3, (y + ey * 2) / 3, 1.6 * U, dk);
    }
  };
  // simple pictures for frames and posters, drawn inside (x, y, w, h)
  V15.picture = (c, kind, x, y, w, h, seed = 1) => {
    const r = rng(seed);
    c.save(); rrect(c, x, y, w, h, 4 * U); c.clip();
    if (kind === 'family' || kind === 'friends') {
      c.fillStyle = kind === 'family' ? '#BFE7FF' : '#FFE3B0'; c.fillRect(x, y, w, h);
      c.fillStyle = '#8FDA74'; c.fillRect(x, y + h * .72, w, h * .3);
      // our cast as tiny blocks: Pip (cobalt), Mina (yellow), Mom (pink), Dad (green)
      const cast = [['#2F6BFF', '#F2C9A0', .9], ['#FFC93C', '#F2C9A0', .72], ['#FF5E9A', '#F2C9A0', 1], ['#22C46E', '#C98D5E', 1.06]];
      const n = kind === 'family' ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const [sh, sk, k] = cast[(i + seed) % 4], bx = x + w * (i + .5) / n, bh = h * .42 * k, hw = Math.min(w / n * .5, h * .2);
        c.fillStyle = sh; rrect(c, bx - hw * .65, y + h * .9 - bh * .7, hw * 1.3, bh * .7, 3 * U); c.fill();
        c.fillStyle = sk; rrect(c, bx - hw / 2, y + h * .9 - bh * .7 - hw * 1.05, hw, hw, 3 * U); c.fill();
        c.fillStyle = INK; c.fillRect(bx - hw * .2, y + h * .9 - bh * .7 - hw * .62, 2 * U, 3 * U); c.fillRect(bx + hw * .12, y + h * .9 - bh * .7 - hw * .62, 2 * U, 3 * U);
      }
    } else if (kind === 'beach') {
      const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#7FD0FF'); g.addColorStop(1, '#CDEFFF'); c.fillStyle = g; c.fillRect(x, y, w, h);
      c.fillStyle = '#3EA6E8'; c.fillRect(x, y + h * .55, w, h * .2); c.fillStyle = '#FFE2A8'; c.fillRect(x, y + h * .74, w, h * .3);
      circle(c, x + w * .75, y + h * .25, h * .12); c.fillStyle = '#FFD23F'; c.fill();
    } else if (kind === 'heart' || kind === 'star') {
      c.fillStyle = kind === 'heart' ? '#FFE0EA' : '#E6E0FF'; c.fillRect(x, y, w, h);
      const s = Math.min(w, h) * .3; c.beginPath();
      if (kind === 'heart') K.heartPath(c, x + w / 2, y + h * .52, s); else K.starPath(c, x + w / 2, y + h * .52, s, .45, 0);
      fillStroke(c, kind === 'heart' ? '#FF5E7E' : '#FFC93C', 2 * U);
    } else if (kind === 'rainbow') {
      c.fillStyle = '#EAF7FF'; c.fillRect(x, y, w, h);
      ['#FF5E6C', '#FFA54C', '#FFD45C', '#58C46B', '#4C9BF0'].forEach((col, i) => { c.beginPath(); c.arc(x + w / 2, y + h * .8, w * (.42 - i * .07), Math.PI, 0); c.lineWidth = w * .065; c.strokeStyle = col; c.stroke(); });
    } else if (kind === 'rocket') {
      c.fillStyle = '#2B2E6E'; c.fillRect(x, y, w, h);
      for (let i = 0; i < 9; i++) { circle(c, x + r() * w, y + r() * h, 2 * U); c.fillStyle = '#FFFFFF'; c.fill(); }
      c.save(); c.translate(x + w / 2, y + h * .55); c.rotate(-.5); const s = Math.min(w, h) * .3;
      c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * .5, -s * .3, s * .32, s * .6); c.lineTo(-s * .32, s * .6); c.quadraticCurveTo(-s * .5, -s * .3, 0, -s); fillStroke(c, '#F4F4FA', 2 * U);
      circle(c, 0, -s * .2, s * .16); fillStroke(c, '#5CC8FF', 2 * U); c.beginPath(); c.moveTo(-s * .2, s * .6); c.lineTo(0, s * 1.05); c.lineTo(s * .2, s * .6); fillStroke(c, '#FF8A3D', 0); c.restore();
    } else if (kind === 'game') {
      c.fillStyle = '#5B8CFF'; c.fillRect(x, y, w, h); c.fillStyle = '#7ED957'; c.fillRect(x, y + h * .7, w, h * .3);
      for (let i = 0; i < 4; i++) { c.fillStyle = ['#FF5E6C', '#FFD45C', '#FFFFFF', '#B794FF'][i]; c.fillRect(x + w * (.12 + i * .2), y + h * (.7 - .12 - i * .08), w * .14, h * .1); }
    } else if (kind === 'dino') {
      c.fillStyle = '#FFF1C9'; c.fillRect(x, y, w, h);
      c.fillStyle = '#58C46B'; ellipse(c, x + w * .48, y + h * .62, w * .26, h * .16); c.fill(); ellipse(c, x + w * .72, y + h * .38, w * .1, h * .08); c.fill();
      c.fillRect(x + w * .66, y + h * .38, w * .08, h * .22); c.fillRect(x + w * .34, y + h * .7, w * .06, h * .16); c.fillRect(x + w * .52, y + h * .7, w * .06, h * .16);
    } else if (kind === 'flower') {
      c.fillStyle = '#E9FFF0'; c.fillRect(x, y, w, h); seg(c, x + w / 2, y + h * .9, x + w / 2, y + h * .45, 3 * U, '#3FAE53');
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; circle(c, x + w / 2 + Math.cos(a) * w * .12, y + h * .4 + Math.sin(a) * w * .12, w * .1); c.fillStyle = '#FF8FB1'; c.fill(); }
      circle(c, x + w / 2, y + h * .4, w * .08); c.fillStyle = '#FFD45C'; c.fill();
    } else { // hills (default landscape)
      const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#8FD3FF'); g.addColorStop(1, '#D9F1FF'); c.fillStyle = g; c.fillRect(x, y, w, h);
      circle(c, x + w * .72, y + h * .3, h * .13); c.fillStyle = '#FFD23F'; c.fill();
      c.fillStyle = '#7ED957'; ellipse(c, x + w * .3, y + h * 1.02, w * .55, h * .4); c.fill(); c.fillStyle = '#5EC44A'; ellipse(c, x + w * .85, y + h * 1.08, w * .5, h * .4); c.fill();
    }
    c.restore();
  };

  // ---------------------------------------------------------------- the view through a window (static, cheerful)
  V15.view = (c, R, x, y, w, h, kind = 'garden', o = {}) => {
    const tod = R.tod, night = tod.night >= .9, eve = tod.name === 'evening';
    const g = c.createLinearGradient(0, y, 0, y + h);
    if (night) { g.addColorStop(0, '#1B2468'); g.addColorStop(1, '#3B4AA8'); }
    else if (eve) { g.addColorStop(0, '#8E6BD8'); g.addColorStop(.6, '#FF9FA8'); g.addColorStop(1, '#FFD08A'); }
    else { g.addColorStop(0, '#7CC9FF'); g.addColorStop(1, '#CFEFFF'); }
    c.fillStyle = g; c.fillRect(x, y, w, h);
    const hz = y + h * (o.horizon ?? .62), sd = (o.seed || 1) * 7;
    if (night) { for (let i = 0; i < 14; i++) { circle(c, x + hash1(sd + i) * w, y + hash1(sd + i * 3.3) * h * .5, (1.5 + hash1(i) * 2) * U); c.fillStyle = '#FFFFFF'; c.fill(); } circle(c, x + w * .76, y + h * .2, h * .08); fillStroke(c, '#FFF3C4', 0); }
    else { const sx = x + w * (o.sunX ?? .78), sy = y + h * (eve ? .5 : .18); K.glow(c, sx, sy, h * .3, eve ? '#FFD08A' : '#FFF6C9', .6, 'source-over'); circle(c, sx, sy, h * .075); fillStroke(c, eve ? '#FFB347' : '#FFD84A', 0); }
    // clouds
    if (!night) for (let i = 0; i < 2; i++) {
      const cx = x + w * (.22 + i * .5) + Math.sin(R.t * .15 + i) * 8 * U, cy = y + h * (.16 + i * .1), s = w * .1;
      c.beginPath(); c.arc(cx - s, cy, s * .7, 0, TAU); c.arc(cx, cy - s * .35, s * .9, 0, TAU); c.arc(cx + s, cy, s * .7, 0, TAU); c.rect(cx - s, cy, s * 2, s * .7);
      c.fillStyle = 'rgba(255,255,255,.95)'; c.fill();
    }
    const oc = col => night ? mixc(col, '#1B2468', .55) : eve ? mixc(col, '#B0608A', .18) : col;
    if (kind === 'city' || kind === 'street') {
      for (let i = 0; i < 6; i++) { const bw = w * .2, bx = x + i * w * .19 - w * .05, bh = h * (.18 + hash1(sd + i) * .22); c.fillStyle = oc(['#FFB3A7', '#FFE08A', '#A8D8FF', '#C9B8FF', '#FFCFA8', '#B8F0C8'][i]); c.fillRect(bx, hz - bh, bw, bh + h); c.strokeStyle = rgba(INK, .5); c.lineWidth = 1.6 * U; c.strokeRect(bx, hz - bh, bw, bh + h);
        c.fillStyle = night ? '#FFE69A' : 'rgba(255,255,255,.75)'; for (let k = 0; k < 2; k++) c.fillRect(bx + bw * (.22 + k * .36), hz - bh + bh * .25, bw * .2, bh * .2); }
      c.fillStyle = oc('#8BD86A'); c.fillRect(x, hz, w, h); c.fillStyle = oc('#9AA3B5'); c.fillRect(x, hz + h * .12, w, h);
      return;
    }
    // far trees and hills
    c.fillStyle = oc('#9FE08A'); ellipse(c, x + w * .2, hz + h * .06, w * .45, h * .14); c.fill(); ellipse(c, x + w * .85, hz + h * .07, w * .5, h * .16); c.fill();
    for (let i = 0; i < 5; i++) { const tx = x + w * (i * .25 - .05), ty = hz - h * .02, r0 = w * (.09 + hash1(sd + i) * .05); c.beginPath(); c.arc(tx, ty, r0, 0, TAU); c.arc(tx + r0 * .7, ty + r0 * .2, r0 * .8, 0, TAU); fillStroke(c, oc(i % 2 ? '#4FB85A' : '#5CC566'), 1.8 * U, rgba(INK, .55)); }
    c.fillStyle = oc('#8EDB6A'); c.fillRect(x, hz + h * .04, w, h);
    // picket fence with flower dots
    const fy = hz + h * .06, fh = h * .13, n = Math.max(5, Math.round(w / (28 * U)));
    c.fillStyle = oc('#FFFFFF'); c.fillRect(x, fy + fh * .35, w, fh * .12); c.fillRect(x, fy + fh * .7, w, fh * .12);
    for (let i = 0; i < n; i++) { const px = x + (i + .5) * w / n, pw = w / n * .5; c.beginPath(); c.moveTo(px - pw / 2, fy + fh); c.lineTo(px - pw / 2, fy + pw * .4); c.lineTo(px, fy); c.lineTo(px + pw / 2, fy + pw * .4); c.lineTo(px + pw / 2, fy + fh); c.closePath(); fillStroke(c, oc('#FFFFFF'), 1.6 * U, rgba(INK, .6)); }
    for (let i = 0; i < 9; i++) { circle(c, x + w * hash1(sd + i * 1.7), fy + fh * (.2 + hash1(sd + i * 2.9) * .5), 3.4 * U); c.fillStyle = oc(['#FF7FA8', '#FFD45C', '#FFFFFF', '#FF8A5C'][i % 4]); c.fill(); }
    // hedge with pink flowers in the front corner
    if (o.bush !== false) for (const [bx, bs] of [[x + w * .1, .26], [x + w * .95, .3]]) {
      const by = y + h * .96, r0 = w * bs * .5; c.beginPath(); c.arc(bx - r0 * .6, by, r0 * .6, 0, TAU); c.arc(bx, by - r0 * .35, r0 * .7, 0, TAU); c.arc(bx + r0 * .6, by, r0 * .6, 0, TAU);
      fillStroke(c, oc('#3FAE4F'), 1.8 * U, rgba(INK, .6)); for (let k = 0; k < 5; k++) { circle(c, bx + (hash1(bx + k) - .5) * r0 * 1.6, by - r0 * (.1 + hash1(k * 3 + bx) * .6), 4 * U); c.fillStyle = oc('#FF8FB1'); c.fill(); }
    }
    if (o.doghouse) { const dx = x + w * (o.dogX ?? .62), dy = fy + fh * 1.25, dw = w * .16; c.beginPath(); c.moveTo(dx - dw / 2, dy); c.lineTo(dx - dw / 2, dy - dw * .55); c.lineTo(dx, dy - dw * .95); c.lineTo(dx + dw / 2, dy - dw * .55); c.lineTo(dx + dw / 2, dy); c.closePath(); fillStroke(c, oc('#F26B5E'), 1.8 * U); c.beginPath(); c.moveTo(dx - dw * .62, dy - dw * .5); c.lineTo(dx, dy - dw * 1.02); c.lineTo(dx + dw * .62, dy - dw * .5); c.lineWidth = 5 * U; c.strokeStyle = oc('#FFFFFF'); c.stroke(); ellipse(c, dx, dy - dw * .18, dw * .17, dw * .2); c.fillStyle = '#3A2A30'; c.fill(); }
  };
  // two drapes on a rod above (x, y) spanning w, falling h; o: { color, pattern 'plain'|'dots'|'stars', open, tie, rod }
  V15.drapes = (c, R, x, y, w, h, col, o = {}) => {
    const dk = darken(col, .14), lt = lighten(col, .12), dw = w * (o.open === false ? .5 : .2);
    for (const side of [-1, 1]) {
      const ox = side < 0 ? x : x + w, dir = -side, inner = ox + dir * dw, tieY = y + h * .6, sway = Math.sin(R.t * .9 + side) * 3 * U;
      c.beginPath(); c.moveTo(ox, y); c.lineTo(inner, y);
      c.quadraticCurveTo(inner + dir * 6 * U, tieY - h * .2, ox + dir * dw * .45, tieY);
      c.quadraticCurveTo(ox + dir * dw * .7 + sway, y + h * .85, ox + dir * dw * .95 + sway, y + h);
      c.lineTo(ox - dir * 6 * U, y + h); c.closePath();
      const g = c.createLinearGradient(ox, 0, inner, 0); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, i % 2 ? lt : (i % 4 ? col : dk));
      c.fillStyle = g; c.fill();
      if (o.pattern === 'dots' || o.pattern === 'stars') { c.save(); c.clip(); c.fillStyle = 'rgba(255,255,255,.55)'; for (let yy = y + 20 * U; yy < y + h; yy += 46 * U) for (let xx = Math.min(ox, inner) - 20 * U; xx < Math.max(ox, inner) + 20 * U; xx += 40 * U) { circle(c, xx + ((yy / (46 * U)) % 2) * 20 * U, yy, (o.pattern === 'stars' ? 4 : 5) * U); c.fill(); } c.restore(); }
      c.lineWidth = LW; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
      if (o.tie !== false) { const tx = ox + dir * dw * .45; rrect(c, Math.min(ox, tx) - 6 * U, tieY - 8 * U, Math.abs(tx - ox) + 12 * U, 16 * U, 8 * U); fillStroke(c, o.tie || '#FFD45C', LW2); }
    }
    if (o.rod !== false) { const rc = o.rod || '#B9773F'; rrect(c, x - 26 * U, y - 12 * U, w + 52 * U, 14 * U, 7 * U); fillStroke(c, rc, LW2); for (const ex of [x - 30 * U, x + w + 30 * U]) { circle(c, ex, y - 5 * U, 13 * U); fillStroke(c, rc, LW2); } }
  };

  // ---------------------------------------------------------------- the room painter
  //  spec (style 'v15'): { palette, wall: { color, pattern dots|stars|hearts|stripes|plain, accent, size },
  //    band: { kind 'tile'|'wainscot'|'beadboard'|'none', h (px above the wall base), color, line },
  //    floor: { kind plain|tile|checker|herringbone|carpet, color, color2 }, back, mid, front, foreground, rug, glow, spots,
  //    light: { window: [x, y] (wall px, glow centre), warm 0..1, a }, ceiling 0..1 (darker top edge, default .1) }
  const WB = () => FLOOR - 240 * U, zY = z => lerp(WB() + 40 * U, FLOOR - 12 * U, clamp(z ?? .5));
  V15.room = function (ctx, cam, t, sp) {
    const P = sp._pal || V15.pal(sp.palette); V15._cur = P;
    const wb = WB(), wall = sp.wall || {}, fl = sp.floor || {}, band = sp.band || {};
    const hide = k => typeof window !== 'undefined' && window.__HIDE && window.__HIDE[k];
    const spots = { hero: [CX, FLOOR], center: [CX, FLOOR], left: [CX - 260 * U, FLOOR], right: [CX + 260 * U, FLOOR], back: [CX, zY(.35)], c: [CX, FLOOR], l: [CX - 260 * U, FLOOR], r: [CX + 260 * U, FLOOR] };
    for (const [k, v] of Object.entries(sp.spots || {})) spots[k] = [CX + (v[0] || 0) * U, v[1] === undefined ? FLOOR : zY(v[1])];
    const wcol = wall.color || P.wall, bandH = (band.h ?? 300) * U;
    const wainscot = band.kind === 'wainscot' || band.kind === 'beadboard';
    const S = {
      spots, messKind: sp.mess || 'toys',
      wall: { col: wcol, pattern: wall.pattern || 'dots', pcol: wall.accent || P.wallDot, psize: (wall.size || 90) * U,
              wain: wainscot ? { h: bandH, col: band.color || P.band, rail: P.trim, panels: band.kind === 'wainscot', stitch: false } : false,
              skirt: { h: 34 * U, col: wall.skirt || P.skirt }, crown: wall.trim === false ? false : { col: wall.trim || P.trim, h: 24 * U },
              scallop: false, seams: false, sheen: false, ceil: darken(wcol, .12) },
      floor: { kind: fl.kind || 'plain', col: fl.color || P.floor, col2: fl.color2 || P.floor2, cols: fl.colors, size: (fl.size || 140) * U },
      back: (c, R, V) => {
        applyCam(c, cam, K.PW);
        if (hide('set')) return;
        // tile backsplash band (kitchens, bathrooms): white tiles with a soft grout line
        if (band.kind === 'tile') {
          const y1 = wb - 34 * U, y0 = y1 - bandH, ts = (band.size || 64) * U, x0 = V.x0 - 40 * U, x1 = V.x1 + 40 * U;
          c.fillStyle = band.color || P.band; c.fillRect(x0, y0, x1 - x0, y1 - y0);
          c.beginPath(); for (let y = y1; y > y0; y -= ts) { c.moveTo(x0, y); c.lineTo(x1, y); }
          for (let j = 0, y = y1; y > y0; y -= ts, j++) for (let x = CX + ((j % 2) * ts / 2) - Math.ceil((CX - x0) / ts) * ts; x < x1; x += ts) { c.moveTo(x, y); c.lineTo(x, Math.max(y0, y - ts)); }
          c.lineWidth = 2.4 * U; c.strokeStyle = band.line || P.bandLine; c.stroke();
          seg(c, x0, y0, x1, y0, LW2, rgba(INK, .55));
        }
        // soft window light on the wall and a darker ceiling edge (the room has a light source)
        const L = sp.light || {};
        if (L.window) K.glow(c, CX + L.window[0] * U, wb - (L.window[1] ?? 700) * U, (L.r || 620) * U, L.color || '#FFF7D6', L.a ?? .45, 'screen');
        for (const it of sp.back || []) PARTS.draw(c, R, it, CX + (it.x || 0) * U, PARTS.isWall(it.part) ? wb - (it.y ?? 420) * U : wb - (it.y || 0) * U);
        for (const gl of sp.glow || []) K.glow(c, CX + (gl.x || 0) * U, wb - (gl.y || 500) * U, (gl.r || 400) * U, gl.color || '#FFE9A8', gl.a ?? .4);
        const top = -60 * U, ce = sp.ceiling ?? .1;
        if (ce > 0) { const g = c.createLinearGradient(0, top, 0, top + 520 * U); g.addColorStop(0, rgba(darken(wcol, .5), ce)); g.addColorStop(1, rgba(darken(wcol, .5), 0)); c.fillStyle = g; c.fillRect(V.x0 - 50 * U, top - 400 * U, V.x1 - V.x0 + 100 * U, 920 * U); }
        // the wall meets the floor: a soft ambient shadow above the skirting
        { const g = c.createLinearGradient(0, wb - 120 * U, 0, wb); g.addColorStop(0, rgba(INK, 0)); g.addColorStop(1, rgba(INK, .08)); c.fillStyle = g; c.fillRect(V.x0 - 50 * U, wb - 120 * U, V.x1 - V.x0 + 100 * U, 120 * U); }
      },
      floorFx: (c, F, R) => {
        if (hide('set')) return;
        // floor: a gentle gradient (lighter toward the camera) and plank lines for wood
        if ((fl.kind || 'plain') === 'plain') {
          SCREEN(c); const a = F(CX, 0), b = F(CX, F.vmax);
          c.save(); c.beginPath(); K.quadF(c, F, -2 * W, 0, 3 * W, F.vmax); c.clip();
          if (fl.planks !== false) { c.beginPath(); for (let k = 1; k < 7; k++) { const v = F.vmax * k / 7, p0 = F(-2 * W, v), p1 = F(3 * W, v); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); } c.lineWidth = 2.2 * U; c.strokeStyle = rgba(darken(fl.color || P.floor, .35), .35); c.stroke(); }
          const g = c.createLinearGradient(0, a[1], 0, b[1]); g.addColorStop(0, rgba(INK, .1)); g.addColorStop(1, 'rgba(255,255,255,.08)'); c.fillStyle = g; c.fillRect(0, a[1], W, b[1] - a[1] + 600 * U);
          c.restore();
        }
        if (sp.rug) K.rug(c, F, CX + (sp.rug.x || 0) * U, sp.rug.v ?? .72, (sp.rug.w || 420) * U, sp.rug.d ?? .4, { shape: sp.rug.shape || 'oval', col: sp.rug.color || P.accent, col2: sp.rug.color2 || '#FFFFFF', inner: sp.rug.inner ?? true, innerCol: sp.rug.innerColor || lighten(sp.rug.color || P.accent, .25), b: 0 });
      },
      main: (c, R) => { applyCam(c, cam, 1); if (hide('set')) return; for (const it of (sp.mid || []).slice().sort((a, b) => (a.z ?? .5) - (b.z ?? .5))) PARTS.draw(c, R, it, CX + (it.x || 0) * U, zY(it.z)); },
      fg: [],
    };
    const sink = sp.frontSink || 0;      // per shot (sets_studio V15 framing): the front piece sits lower so it hides legs, not chests
    if ((sp.front || []).length) S.fg.push([1, (c, R) => { if (hide('front') || hide('set')) return; for (const it of sp.front) PARTS.draw(c, R, it, CX + (it.x || 0) * U, FLOOR + (it.dy ?? 40) * U + sink); }]);
    for (const it of sp.foreground || []) S.fg.push([it.p || 1.45, (c, R) => { if (hide('fg') || hide('set')) return; PARTS.draw(c, R, it, CX + (it.x || 0) * U, FLOOR + (it.dy ?? 330) * U); }]);
    return SETKIT._interior(ctx, cam, t, Object.assign({ time: sp.time, fg: sp.fg }, sp.setO || {}), S);
  };
})();
