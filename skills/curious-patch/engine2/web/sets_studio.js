// =====================================================================================
//  sets_studio.js · Studio layer (V14): scenes from DATA, shots from CARDS.
//  An LLM (or a person) writes only JSON: a place spec and one card per shot. This file turns them into the
//  engine's sets and SHOTS, so no episode hand-writes drawing or camera code. Built from the reference library
//  (skills/curious-patch/studio/library, 425 labelled competitor shots):
//    - 60 % of competitor shots have an object in FRONT of the cast (desk, bed, counter): spec.front / spec.foreground
//    - ~9-10 real places per Short, most invented for that story: SCENEKIT builds a new room from ~20 lines of JSON
//    - 17 % of shots are inserts / screens / showcases on abstract backdrops: SETS.backdrop + the templates below
//
//  SCENEKIT.register(spec) -> SETS[spec.id]   spec (all sizes in 1080-based px, x = offset from frame centre):
//    { id, kind: 'room' | 'backdrop' | 'base', time, env: {sat, contrast, bright},
//      wall:  { color, pattern: plain|dots|stripes|stars|starprint|hearts|diamond|quilt|gingham, accent, trim, skirt, wain },
//      floor: { kind: herringbone|patch|tile|checker|carpet|plain, color, color2 },
//      back:  [ { part, x, y (centre height above the wall base), w, h, ...part options } ],   on the back wall
//      mid:   [ { part, x, z (0 against the wall .. 1 at the cast line), w, h, ... } ],       floor pieces behind the cast
//      front: [ { part, x, w, h, dy } ],    pieces IN FRONT of the cast on the cast plane (they cover legs: the desk trick)
//      foreground: [ { part, x, w, h, p (1.3-1.7, blurred) } ],
//      rug: { color, color2, x, w, d }, glow: [{ x, y, r, color, a }], spots: { name: [x, z] } }
//    kind 'backdrop': { style: burst|rays|dots|stripes|grid|swirl|gradient, colors: [a, b], icons: 'coin'|'star'|'heart'|... }
//    kind 'base': { base: 'patchPark' | 'kitchen' | ..., options: {...} } (an existing engine set, re-dressed)
//  PARTS: window door frame poster shelf bookcase clock tv lamp plant sofa armchair table chair bed desk counter
//         fridge stove sink lockers board corkboard teacherDesk studentDesk toyChest monitor bunting lights box
//         sign screenWall shopShelf tub bleachers scoreboard podium prop pillar arch   (new ones drawn below)
//  STUDIO.build(PLAN) -> SHOTS     PLAN = { scenes: [spec...], cards: [card...], counter, music }   (see studio/schemas)
// =====================================================================================
var SETS = window.SETS = window.SETS || {};
var SCENEKIT = window.SCENEKIT = window.SCENEKIT || {};
var PARTS = window.PARTS = window.PARTS || {};
var SHOTKIT = window.SHOTKIT = window.SHOTKIT || {};
var STUDIO = window.STUDIO = window.STUDIO || {};
(function () {
  'use strict';
  const K = SETKIT, LONG = FORMAT === 'long';
  const L2 = 3.2 * U, L3 = 2.2 * U;
  const WB = () => FLOOR - 240 * U;
  const M = (c, R, x, y, size, fn) => K.morph(c, R.bp(x, y), x, y, fn, size);
  const ink = col => (typeof CP !== 'undefined' && CP.inkOf) ? CP.inkOf(col) : INK;
  // V15 layout pass (tools/layout.js): window.__HIDE = { ui, graphics, vfx, hud, caption, front, fg, props, cast } draws the
  // frame without that layer; the OpenCV checker (studio/tools/layout_qa.py) turns the differences into element masks
  const _HIDE = k => typeof window !== 'undefined' && window.__HIDE && window.__HIDE[k];
  STUDIO.hidden = _HIDE;
  const num = (v, d) => (typeof v === 'number' ? v : d);
  // ---------- new parts (house style: flat fill, soft gradient, INK outline, a stitched seam) ----------
  const stitchBox = (c, x, y, w, h, r, col) => { if (K.stitchRect) K.stitchRect(c, x, y, w, h, r, col || K.THREAD, { in: 8 * U, dash: .7 }); };
  const NEW = {
    sign: (c, R, it, x, y) => {        // stitched banner with text; it: text, color, fg, w, h, rot, shape 'banner'|'board'
      const w = it.w * U, h = it.h * U, col = it.color || '#E8424F';
      c.save(); c.translate(x, y); c.rotate(it.rot ?? -.02);
      if (it.shape === 'board') panel(c, -w / 2, -h / 2, w, h, col, { r: 14 * U, lw: L2, gloss: it.gloss ?? false });
      else { pathPts(c, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2 + h * .35, 0], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2 - h * .35, 0]]); fillStroke(c, col, L2); }
      stitchBox(c, -w / 2 + 6 * U, -h / 2 + 6 * U, w - 12 * U, h - 12 * U, 8 * U);
      text(c, it.text || 'SIGN', 0, 2 * U, Math.min(h * .55, w / Math.max(4, (it.text || 'SIGN').length) * 1.6), it.fg || '#FFF6E0', INK, 7 * U, TITLE, 400);
      c.restore();
    },
    screenWall: (c, R, it, x, y) => {  // a big wall display / monitor bank; it: color (screen), text, icon, frame
      const w = it.w * U, h = it.h * U, t = R.t;
      panel(c, x - w / 2, y - h / 2, w, h, it.frame || '#2A2440', { r: 18 * U, lw: L2 });
      const sx = x - w / 2 + 16 * U, sy = y - h / 2 + 16 * U, sw = w - 32 * U, sh = h - 32 * U, g = c.createLinearGradient(0, sy, 0, sy + sh);
      g.addColorStop(0, lighten(it.color || '#3E8BFF', .25)); g.addColorStop(1, darken(it.color || '#3E8BFF', .2));
      rrect(c, sx, sy, sw, sh, 10 * U); c.fillStyle = g; c.fill();
      c.save(); rrect(c, sx, sy, sw, sh, 10 * U); c.clip(); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(sx + ((t * 60 * U) % (sw * 1.6)) - sw * .3, sy, sw * .12, sh); c.restore();
      if (it.text) text(c, it.text, x, y + (it.icon ? sh * .22 : 0), Math.min(sh * .26, sw / Math.max(5, it.text.length) * 1.7), '#FFFFFF', INK, 6 * U, TITLE, 400);
      if (it.icon && UI.icon) UI.icon(c, it.icon, x, y - sh * .12, sh * .2);
    },
    shopShelf: (c, R, it, x, yB) => {  // tall stocked shelving (store, pantry, toy shop); it: color, rows, items colours
      const w = it.w * U, h = it.h * U, rows = it.rows || 4, col = it.color || '#C18F49', cols = it.items || ['#FF5E7E', '#FFC93C', '#3E8BFF', '#26C966', '#B06BFF'];
      panel(c, x - w / 2, yB - h, w, h, darken(col, .15), { r: 8 * U, lw: L2 });
      for (let r = 0; r < rows; r++) {
        const sy = yB - h + (r + 1) * h / rows - 12 * U, n = Math.max(3, Math.round(w / (70 * U)));
        for (let i = 0; i < n; i++) { const bw = w / n * .78, bh = h / rows * (.5 + .3 * hash1(r * 13 + i)), bx = x - w / 2 + (i + .11) * w / n; panel(c, bx, sy - bh, bw, bh, cols[(r * 3 + i) % cols.length], { r: 6 * U, lw: L3, gloss: true }); }
        panel(c, x - w / 2 + 6 * U, sy, w - 12 * U, 14 * U, col, { r: 4 * U, lw: L3 });
      }
    },
    tub: (c, R, it, x, yB) => {        // clawfoot bathtub with bubbles; it: color, bubbles
      const w = it.w * U, h = it.h * U, col = it.color || '#FFFFFF';
      for (const s of [-1, 1]) { rrect(c, x + s * w * .36 - 14 * U, yB - 34 * U, 28 * U, 34 * U, 8 * U); fillStroke(c, '#FFC93C', L3); }
      c.beginPath(); c.moveTo(x - w / 2, yB - h); c.lineTo(x + w / 2, yB - h); c.quadraticCurveTo(x + w / 2, yB - 30 * U, x + w * .3, yB - 30 * U); c.lineTo(x - w * .3, yB - 30 * U); c.quadraticCurveTo(x - w / 2, yB - 30 * U, x - w / 2, yB - h); c.closePath(); fillStroke(c, col, L2);
      rrect(c, x - w / 2 - 10 * U, yB - h - 16 * U, w + 20 * U, 24 * U, 12 * U); fillStroke(c, lighten(col, .05), L2);
      if (it.bubbles !== false) for (let i = 0; i < 9; i++) { const bx = x - w * .42 + i * w * .105, by = yB - h - 20 * U - Math.abs(Math.sin(R.t * 1.5 + i)) * 12 * U; circle(c, bx, by, (18 + 10 * hash1(i)) * U); fillStroke(c, '#F4FBFF', L3); }
    },
    bleachers: (c, R, it, x, yB) => {  // stepped benches; it: color, rows, crowd (true = heads)
      const w = it.w * U, rows = it.rows || 4, sh = (it.h || 360) * U / rows, col = it.color || '#5CA8FF';
      for (let r = rows - 1; r >= 0; r--) {
        const y = yB - (r + 1) * sh, ww = w * (1 - r * .04);
        panel(c, x - ww / 2, y, ww, sh, r % 2 ? col : lighten(col, .15), { r: 4 * U, lw: L3 });
        if (it.crowd) for (let i = 0; i < Math.round(ww / (70 * U)); i++) { const hx = x - ww / 2 + (i + .5) * ww / Math.round(ww / (70 * U)), hy = y - 18 * U + Math.sin(R.t * 3 + i + r) * 3 * U; rrect(c, hx - 18 * U, hy - 20 * U, 36 * U, 38 * U, 8 * U); fillStroke(c, ['#F2C9A0', '#C98D5E', '#8A5A3B', '#FFE0BD'][(i + r) % 4], L3); }
      }
    },
    scoreboard: (c, R, it, x, y) => {  // it: left, right (numbers or text), label
      const w = it.w * U, h = it.h * U;
      panel(c, x - w / 2, y - h / 2, w, h, '#1B1730', { r: 14 * U, lw: L2 });
      text(c, it.label || 'SCORE', x, y - h * .3, h * .16, '#FFC93C', null, 0, TITLE, 400);
      for (const [s, v] of [[-1, it.left ?? 0], [1, it.right ?? 0]]) { rrect(c, x + s * w * .23 - w * .17, y - h * .12, w * .34, h * .5, 8 * U); c.fillStyle = '#0B0910'; c.fill(); text(c, String(v), x + s * w * .23, y + h * .13, h * .34, '#FF3B3B', null, 0, TITLE, 400); }
    },
    podium: (c, R, it, x, yB) => {     // a stitched stage / winner podium; it: color, h, label
      const w = it.w * U, h = (it.h || 120) * U, col = it.color || '#8B4DFF';
      panel(c, x - w / 2, yB - h, w, h, col, { r: 12 * U, lw: L2, gloss: it.gloss ?? false });
      stitchBox(c, x - w / 2, yB - h, w, h, 12 * U);
      if (it.label) text(c, it.label, x, yB - h / 2, h * .42, '#FFF6E0', INK, 6 * U, TITLE, 400);
    },
    pillar: (c, R, it, x, yB) => { const w = it.w * U, h = it.h * U; panel(c, x - w / 2, yB - h, w, h, it.color || '#FFF6E0', { r: 10 * U, lw: L2 }); stitchBox(c, x - w / 2, yB - h, w, h, 10 * U); },
    arch: (c, R, it, x, yB) => { const w = it.w * U, h = it.h * U; K.archPanel(c, x - w / 2, yB - h, w, h, it.color || '#FFC93C', { lw: L2 }); if (it.inner) K.archPanel(c, x - w / 2 + 30 * U, yB - h + 30 * U, w - 60 * U, h - 30 * U, it.inner, { lw: L3 }); },
    coatRack: (c, R, it, x, y) => {    // wall rail with hooks, coats and a cap; it: color (rail), coats [cols]
      const w = it.w * U, cols = it.coats || ['#E8424F', '#3E8BFF', '#FFC93C', '#26C966'], n = cols.length;
      panel(c, x - w / 2, y - 18 * U, w, 36 * U, it.color || '#C18F49', { r: 10 * U, lw: L2 });
      for (let i = 0; i < n; i++) {
        const hx = x - w / 2 + (i + .5) * w / n; circle(c, hx, y, 9 * U); fillStroke(c, '#FFC93C', L3);
        if (i === n - 1 && it.cap !== false) { c.beginPath(); c.ellipse(hx, y + 30 * U, 44 * U, 28 * U, 0, Math.PI, 0); c.closePath(); fillStroke(c, cols[i], L2); rrect(c, hx - 10 * U, y + 26 * U, 66 * U, 12 * U, 6 * U); fillStroke(c, darken(cols[i], .2), L3); continue; }
        c.beginPath(); c.moveTo(hx - 34 * U, y + 14 * U); c.lineTo(hx + 34 * U, y + 14 * U); c.lineTo(hx + 52 * U, y + 190 * U); c.lineTo(hx - 52 * U, y + 190 * U); c.closePath(); fillStroke(c, cols[i], L2);
        c.beginPath(); c.moveTo(hx, y + 16 * U); c.lineTo(hx, y + 186 * U); c.lineWidth = L3; c.strokeStyle = rgba(INK, .5); c.stroke();
      }
    },
    ropeLadder: (c, R, it, x, yB) => { // a rope ladder hanging from a trapdoor; it: color (rope), rungs
      const w = it.w * U, h = it.h * U, top = yB - h, n = it.rungs || 7, sw = Math.sin(R.t * 1.3) * 6 * U;
      panel(c, x - w * .9, top - 30 * U, w * 1.8, 40 * U, '#8A5A3B', { r: 6 * U, lw: L2 });
      for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(x + sd * w / 2, top); c.quadraticCurveTo(x + sd * w / 2 + sw, top + h / 2, x + sd * w / 2 + sw * 1.4, yB - 10 * U); c.lineWidth = 9 * U; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5 * U; c.strokeStyle = it.color || '#E2B36A'; c.stroke(); }
      for (let i = 1; i <= n; i++) { const k = i / (n + 1), yy = top + h * k, dx = sw * 1.2 * k; rrect(c, x - w / 2 - 6 * U + dx, yy - 9 * U, w + 12 * U, 18 * U, 6 * U); fillStroke(c, '#C18F49', L3); }
    },
    velvetRope: (c, R, it, x, yB) => { // gold posts with a sagging red rope (a showcase / stash front piece); it: posts, color
      const w = it.w * U, h = (it.h || 300) * U, n = Math.max(2, it.posts || 3), xs = []; for (let i = 0; i < n; i++) xs.push(x - w / 2 + i * w / (n - 1));
      c.beginPath(); for (let i = 0; i < n - 1; i++) { const a = xs[i], b = xs[i + 1], yy = yB - h * .78; c.moveTo(a, yy); c.quadraticCurveTo((a + b) / 2, yy + h * .32, b, yy); }
      c.lineWidth = 26 * U; c.strokeStyle = INK; c.stroke(); c.lineWidth = 18 * U; c.strokeStyle = it.color || '#C3135A'; c.stroke();
      for (const px of xs) { rrect(c, px - 18 * U, yB - h, 36 * U, h, 12 * U); fillStroke(c, '#FFC93C', L2); circle(c, px, yB - h - 14 * U, 30 * U); fillStroke(c, '#FFD95A', L2); rrect(c, px - 46 * U, yB - 22 * U, 92 * U, 22 * U, 8 * U); fillStroke(c, '#E39A00', L2); }
    },
    fryingPan: (c, R, it, x, yB) => {  // a pan seen slightly from above, handle to the right; it: egg (true = a fried egg in it)
      const w = it.w * U;
      rrect(c, x + w * .4, yB - w * .2, w * .7, w * .12, w * .06); fillStroke(c, '#2A2440', L2);
      c.beginPath(); c.ellipse(x, yB - w * .16, w / 2, w * .2, 0, 0, TAU); fillStroke(c, '#3A3550', L2);
      c.beginPath(); c.ellipse(x, yB - w * .2, w * .42, w * .15, 0, 0, TAU); c.fillStyle = '#55507A'; c.fill();
      if (it.egg !== false) { c.beginPath(); c.ellipse(x - w * .05, yB - w * .2, w * .26, w * .1, .2, 0, TAU); fillStroke(c, '#FFFFFF', L3); circle(c, x - w * .02, yB - w * .21, w * .08); fillStroke(c, '#FFC93C', L3); }
      for (let i = 0; i < 3; i++) { const k = ((R.t * .6 + i / 3) % 1); c.globalAlpha = .5 * (1 - k); circle(c, x - w * .2 + i * w * .2, yB - w * .3 - k * w * .6, w * (.05 + .05 * k)); c.fillStyle = '#FFFFFF'; c.fill(); c.globalAlpha = 1; }
    },
    prop: (c, R, it, x, yB) => {       // any PROP.* drawn at a place: it: name ('egg'|'starNote'|'sock'|'basket'...), opts, w
      const f = PROP[it.name]; if (!f) return; c.save(); c.translate(x, yB); f(Object.assign({ t: R.t }, it.opts || {}))(c, (it.w || 100) * U); c.restore();
    },
  };
  // ---------- adapters: one call per part, in world px. wall parts get (x, centre y); floor parts get (x, base y) ----------
  const WALL = new Set(['window', 'frame', 'poster', 'shelf', 'clock', 'tv', 'board', 'corkboard', 'sign', 'screenWall', 'scoreboard', 'bunting', 'lights', 'coatRack']);
  const SIZE = { window: [380, 460], door: [250, 540], frame: [140, 120], poster: [160, 220], shelf: [260, 0], bookcase: [240, 520], clock: [60, 0], tv: [300, 180],
    lamp: [0, 0], plant: [220, 0], sofa: [620, 0], armchair: [280, 0], table: [420, 140], chair: [110, 0], bed: [440, 0], desk: [380, 200], counter: [700, 230],
    fridge: [230, 520], stove: [240, 240], sink: [200, 0], lockers: [600, 560], board: [560, 300], corkboard: [380, 230], teacherDesk: [460, 230], studentDesk: [200, 0],
    toyChest: [200, 140], monitor: [220, 150], bunting: [900, 0], lights: [900, 0], box: [160, 140], sign: [440, 100], screenWall: [520, 300], shopShelf: [420, 560],
    tub: [460, 210], coatRack: [420, 0], ropeLadder: [130, 700], velvetRope: [760, 300], fryingPan: [170, 0], bleachers: [1000, 360], scoreboard: [380, 200], podium: [320, 120], pillar: [90, 700], arch: [420, 620], prop: [100, 0] };
  const A = {
    window: (c, R, it, x, y, w, h) => K.window(c, R.cam, R.t, R, x - w / 2, y - h / 2, w, h, { view: it.view || 'garden', panes: it.panes || [2, 2], curtains: it.curtains === false ? false : (it.curtains || { col: it.curtain || '#FA7655', pattern: 'gingham', open: 1 }) }),
    door: (c, R, it, x, yB, w, h) => K.door(c, x, yB, w, h, { open: it.open || 0, col: it.color, window: it.porthole, sign: it.sign }),
    frame: (c, R, it, x, y, w, h) => K.frame(c, x, y - h / 2, w, h, { kind: it.kind || 'family', tilt: it.tilt, seed: it.seed }),
    poster: (c, R, it, x, y, w, h) => K.poster(c, x - w / 2, y - h / 2, w, h, { kind: it.kind || 'star', title: it.title, col: it.color, tilt: it.tilt }),
    shelf: (c, R, it, x, y, w) => K.shelf(c, x - w / 2, y, w, it.seed || 1, { items: it.items, col: it.color }),
    bookcase: (c, R, it, x, yB, w, h) => K.bookcase(c, x - w / 2, yB, w, h, it.seed || 1, { col: it.color }),
    clock: (c, R, it, x, y, w) => K.clock(c, x, y, w, it.hours ?? 3, { star: it.star }),
    tv: (c, R, it, x, y, w, h) => K.tv(c, x, y + h / 2, w, h, R.t, { screen: it.screen || 'on' }),
    lamp: (c, R, it, x, yB) => K.lamp(c, x, yB, { lit: it.lit, col: it.color, kind: it.kind }),
    plant: (c, R, it, x, yB, w) => K.plant(c, x, yB, w, { kind: it.kind || 'monstera', t: R.t, seed: it.seed }),
    sofa: (c, R, it, x, yB, w) => K.sofa(c, x, yB, w, { col: it.color }),
    armchair: (c, R, it, x, yB, w) => K.armchair(c, x, yB, w, { col: it.color }),
    table: (c, R, it, x, yB, w, h) => {
      if (!it.solid) return K.table(c, x, yB, w, h, { col: it.color, cloth: it.cloth || false, clothCol: it.clothColor, check: it.check });
      // solid front: a tabletop lip and a cloth that falls to the floor (the competitor's desk / dining front piece)
      const top = yB - h, cc = it.clothColor || '#FFFFFF';
      rrect(c, x - w / 2 - 16 * U, top - 22 * U, w + 32 * U, 30 * U, 10 * U); fillStroke(c, it.color || '#C18F49', L2);
      rrect(c, x - w / 2, top, w, h, 10 * U); fillStroke(c, cc, L2);
      if (it.check) { c.save(); rrect(c, x - w / 2, top, w, h, 10 * U); c.clip(); K.gingham(c, x - w / 2, top, w, h, it.check, 30 * U, .42); c.restore(); rrect(c, x - w / 2, top, w, h, 10 * U); c.lineWidth = L2; c.strokeStyle = INK; c.stroke(); }
      K.scallop && K.scallop(c, x - w / 2, x + w / 2, top + h - 4 * U, 16 * U, it.check || '#FF5E7E', {});
    },
    chair: (c, R, it, x, yB, w) => K.chair(c, x, yB, w, { col: it.color }),
    bed: (c, R, it, x, yB, w) => K.bed(c, x, yB - 160 * U, yB, w, { col: it.color, pattern: it.pattern }),
    desk: (c, R, it, x, yB, w, h) => K.desk(c, x, yB, w, h, { col: it.color }),
    counter: (c, R, it, x, yB, w, h) => K.counter(c, x - w / 2, x + w / 2, yB, h, { col: it.color, top: it.top }),
    fridge: (c, R, it, x, yB, w, h) => K.fridge(c, x, yB, w, h, R.t, { col: it.color, open: it.open }),
    stove: (c, R, it, x, yB, w, h) => K.stove(c, x, yB, w, h, R.t, { on: it.on }),
    sink: (c, R, it, x, yB, w) => K.sink(c, x, yB, w, {}),
    lockers: (c, R, it, x, yB, w, h) => K.lockers(c, x - w / 2, x + w / 2, yB, h, { cols: it.colors, seed: it.seed, t: R.t }),
    board: (c, R, it, x, y, w, h) => K.board(c, x - w / 2, y - h / 2, w, h, R.t, { kind: it.kind || 'chalk' }),
    corkboard: (c, R, it, x, y, w, h) => K.corkboard(c, x - w / 2, y - h / 2, w, h, it.seed || 1, { title: it.title }),
    teacherDesk: (c, R, it, x, yB, w, h) => K.teacherDesk(c, x, yB, w, h, {}),
    studentDesk: (c, R, it, x, yB, w) => K.studentDesk(c, x, yB, w, {}),
    toyChest: (c, R, it, x, yB, w, h) => K.toyChest(c, x, yB, w, h, {}),
    monitor: (c, R, it, x, yB, w, h) => K.monitor(c, x, yB, w, h, R.t, {}),
    bunting: (c, R, it, x, y, w) => K.bunting(c, x - w / 2, y, x + w / 2, y, it.sag ?? 90 * U, {}),
    lights: (c, R, it, x, y, w) => K.threadLights(c, x - w / 2, y, x + w / 2, y, it.sag ?? 90 * U, { lit: true }),
    box: (c, R, it, x, yB, w, h) => K.box(c, x - w / 2, yB - h, w, h, it.color || '#C18F49', { gloss: it.gloss ?? false }),
  };
  for (const k in NEW) A[k] = (c, R, it, x, y, w, h) => NEW[k](c, R, Object.assign({}, it, { w: w / U, h: h / U }), x, y);
  // V15: other files add parts here (sets_v15.js): PARTS.add(name, fn(c, R, it, x, y, w, h), { size: [w, h], wall: bool })
  PARTS.add = (name, fn, o = {}) => { A[name] = fn; if (o.size) SIZE[name] = o.size; if (o.wall) WALL.add(name); };
  PARTS.sizeOf = name => SIZE[name];
  PARTS.list = () => Object.keys(A).sort();
  PARTS.draw = (c, R, it, x, y) => {
    if (_HIDE && _HIDE('set')) return;
    const f = A[it.part]; if (!f) { if (!PARTS._warned) { console.log('PARTS: unknown part ' + it.part); PARTS._warned = 1; } return; }
    const d = SIZE[it.part] || [200, 200], w = num(it.w, d[0]) * U, h = num(it.h, d[1]) * U;
    M(c, R, x, y, Math.max(w, 120 * U), b => f(c, R, it, x, y, w, h));
  };
  PARTS.isWall = p => WALL.has(p);
  // ---------- room builder ----------
  SCENEKIT.specs = {};
  SCENEKIT.register = function (spec) {
    if (!spec || !spec.id) throw new Error('SCENEKIT.register: spec.id missing');
    if (typeof V15 !== 'undefined' && V15.resolve) spec = V15.resolve(spec);   // '@role' colours from the scene's palette
    SCENEKIT.specs[spec.id] = spec;
    if (spec.kind === 'backdrop') SETS[spec.id] = (ctx, cam, t, o = {}) => SETS.backdrop(ctx, cam, t, Object.assign({}, spec, o));
    else if (spec.kind === 'base') SETS[spec.id] = (ctx, cam, t, o = {}) => SETS[spec.base](ctx, cam, t, Object.assign({}, spec.options || {}, o));
    else SETS[spec.id] = (ctx, cam, t, o = {}) => SCENEKIT.room(ctx, cam, t, Object.assign({}, spec, o));
    return SETS[spec.id];
  };
  const zY = z => lerp(WB() + 40 * U, FLOOR - 12 * U, clamp(z ?? .5));
  SCENEKIT.room = function (ctx, cam, t, sp) {
    if (sp.style === 'v15' && typeof V15 !== 'undefined' && V15.room) return V15.room(ctx, cam, t, sp);
    const wb = WB(), wall = sp.wall || {}, fl = sp.floor || {};
    const spots = { hero: [CX, FLOOR], center: [CX, FLOOR], left: [CX - 260 * U, FLOOR], right: [CX + 260 * U, FLOOR], back: [CX, zY(.35)], c: [CX, FLOOR], l: [CX - 260 * U, FLOOR], r: [CX + 260 * U, FLOOR] };
    for (const [k, v] of Object.entries(sp.spots || {})) spots[k] = [CX + (v[0] || 0) * U, v[1] === undefined ? FLOOR : zY(v[1])];
    const S = {
      spots, messKind: sp.mess || 'toys',
      wall: { col: wall.color || '#BFD9F5', pattern: wall.pattern || 'plain', pcol: wall.accent || lighten(wall.color || '#BFD9F5', .12), psize: (wall.size || 80) * U,
              wain: wall.wain === undefined ? false : wall.wain, skirt: { h: 36 * U, col: wall.skirt || darken(wall.color || '#BFD9F5', .35) },
              crown: wall.trim === false ? false : { col: wall.trim || '#FFFBF2', h: 26 * U }, scallop: wall.scallop ?? false, seams: wall.seams ?? false },
      floor: { kind: fl.kind || 'tile', col: fl.color || '#E6DAC4', col2: fl.color2, cols: fl.colors, size: (fl.size || 120) * U },
      back: (c, R) => {
        applyCam(c, cam, K.PW);
        for (const it of sp.back || []) PARTS.draw(c, R, it, CX + (it.x || 0) * U, PARTS.isWall(it.part) ? wb - (it.y ?? 420) * U : wb - (it.y || 0) * U);
        for (const gl of sp.glow || []) K.glow(c, CX + (gl.x || 0) * U, wb - (gl.y || 500) * U, (gl.r || 400) * U, gl.color || '#FFE9A8', gl.a ?? .4);
      },
      floorFx: (c, F, R) => { if (sp.rug) K.rug(c, F, CX + (sp.rug.x || 0) * U, sp.rug.v ?? .72, (sp.rug.w || 420) * U, sp.rug.d ?? .4, { col: sp.rug.color || '#F5977A', col2: sp.rug.color2 || '#FFFBF2', inner: true, innerCol: '#FFF6E0', b: R.bp(CX, FLOOR - 60 * U) }); },
      main: (c, R) => { applyCam(c, cam, 1); for (const it of (sp.mid || []).slice().sort((a, b) => (a.z ?? .5) - (b.z ?? .5))) PARTS.draw(c, R, it, CX + (it.x || 0) * U, zY(it.z)); },
      fg: [],
    };
    if ((sp.front || []).length) S.fg.push([1, (c, R) => { if (_HIDE('front')) return; for (const it of sp.front) PARTS.draw(c, R, it, CX + (it.x || 0) * U, FLOOR + (it.dy ?? 40) * U); }]);
    for (const it of sp.foreground || []) S.fg.push([it.p || 1.45, (c, R) => { if (_HIDE('fg')) return; PARTS.draw(c, R, it, CX + (it.x || 0) * U, FLOOR + (it.dy ?? 330) * U); }]);
    return SETKIT._interior(ctx, cam, t, Object.assign({ time: sp.time, fg: sp.fg }, sp.setO || {}), S);
  };
  // ---------- abstract backdrops (reveals, giant faces, showcases, screens) ----------
  SETS.backdrop = function (ctx, cam, t, o = {}) {
    const [a, b] = o.colors || ['#7A3CFF', '#3B1CA8'], st = o.style || 'burst', sp = o.speed ?? .25;
    const cx = CX + ((cam && cam.x) ? (CX - cam.x) * .08 : 0), cy = H * (o.cy ?? .42);
    SCREEN(ctx); ctx.save();
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * .8); g.addColorStop(0, lighten(a, .25)); g.addColorStop(.55, a); g.addColorStop(1, b);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (st === 'burst' || st === 'rays') {
      const n = o.rays || 18; ctx.translate(cx, cy); ctx.rotate(t * sp); ctx.fillStyle = rgba('#FFFFFF', st === 'burst' ? .16 : .1);
      for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.moveTo(0, 0); const a0 = i / n * TAU, a1 = a0 + TAU / n / 2; ctx.lineTo(Math.cos(a0) * H * 1.5, Math.sin(a0) * H * 1.5); ctx.lineTo(Math.cos(a1) * H * 1.5, Math.sin(a1) * H * 1.5); ctx.closePath(); ctx.fill(); }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    } else if (st === 'dots') { ctx.fillStyle = rgba('#FFFFFF', .12); const s = 70 * U, off = (t * 30 * U) % s; for (let y = -s; y < H + s; y += s) for (let x = -s; x < W + s; x += s) { circle(ctx, x + off + ((y / s) % 2) * s / 2, y + off, 12 * U); ctx.fill(); } }
    else if (st === 'stripes') { ctx.fillStyle = rgba('#FFFFFF', .1); const s = 90 * U, off = (t * 40 * U) % (s * 2); ctx.translate(CX, CY); ctx.rotate(-.5); for (let x = -H * 1.5 + off; x < H * 1.5; x += s * 2) ctx.fillRect(x, -H * 1.5, s, H * 3); ctx.setTransform(1, 0, 0, 1, 0, 0); }
    else if (st === 'grid') { ctx.strokeStyle = rgba('#FFFFFF', .14); ctx.lineWidth = 3 * U; const s = 110 * U, off = (t * 25 * U) % s; ctx.beginPath(); for (let x = off - s; x < W + s; x += s) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = off - s; y < H + s; y += s) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke(); }
    else if (st === 'swirl') { ctx.translate(cx, cy); for (let i = 0; i < 10; i++) { ctx.rotate(TAU / 10); ctx.beginPath(); for (let r = 0; r < H; r += 20 * U) ctx.lineTo(Math.cos(r * .004 + t * sp * 4) * r, Math.sin(r * .004 + t * sp * 4) * r); ctx.lineWidth = 26 * U; ctx.strokeStyle = rgba('#FFFFFF', .08); ctx.stroke(); } ctx.setTransform(1, 0, 0, 1, 0, 0); }
    const vg = ctx.createRadialGradient(cx, cy, Math.min(W, H) * .4, cx, cy, Math.max(W, H) * .8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, rgba(darken(b, .4), .45)); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (o.icons && UI.icon) for (let i = 0; i < (o.iconCount || 10); i++) {
      const h1 = hash1(i * 7.1 + 3), h2 = hash1(i * 3.3 + 9), x = h1 * W, y = ((h2 * H - t * (40 + 30 * h1) * U) % H + H) % H, r = (22 + 18 * hash1(i)) * U;
      ctx.save(); ctx.globalAlpha = .5; ctx.translate(x, y); ctx.rotate(Math.sin(t + i) * .4); UI.icon(ctx, Array.isArray(o.icons) ? o.icons[i % o.icons.length] : o.icons, 0, 0, r); ctx.restore();
    }
    ctx.restore();
    return { floor: FLOOR, spots: { hero: [CX, FLOOR], center: [CX, FLOOR], c: [CX, FLOOR], left: [CX - 260 * U, FLOOR], right: [CX + 260 * U, FLOOR], l: [CX - 260 * U, FLOOR], r: [CX + 260 * U, FLOOR] }, fg: () => { } };
  };

  // =====================================================================================
  //  SHOTKIT: the shot templates (the competitor's shot vocabulary, from the library) -> SCENE camera options
  //  Each returns { on, size, angle, cam, pov, ots, ... } merged into the card's SCENE options.
  // =====================================================================================
  const CAST1 = card => (card.cast || [])[0] && card.cast[0].id;
  // Extreme faces for studio cards. Each carries _set, the mouth family it TALKS with: lip sync used to replace an
  // extreme face's mouth with neutral visemes, so a screaming or smug character lost the expression on every word.
  let STUDIO_X = null;
  const studioX = () => {
    if (STUDIO_X && STUDIO_X._ok) return STUDIO_X;
    const XF = (typeof DRESS_EXTREME !== 'undefined') ? DRESS_EXTREME : null;
    if (!XF) console.error('STUDIO: DRESS_EXTREME is not loaded: extreme faces would render plain');
    const X = XF || {};
    STUDIO_X = {
    jawdrop: Object.assign({}, X.jawdrop, { _set: 'shock' }), rage: Object.assign({}, X.rage, { _set: 'angry' }),
    greed: Object.assign({}, X.greed, { _set: 'smug' }), lovestruck: Object.assign({}, X.lovestruck, { _set: 'base' }),
    starstruck: Object.assign({}, X.starstruck, { _set: 'base' }), busted: Object.assign({}, X.busted, { _set: 'worried' }),
    smugmax: Object.assign({}, X.smugmax, { _set: 'smug' }),
    scream: { eyes: 'wide', brows: 'worried', mouth: 'yell', sweat: true, _set: 'yell' },          // a loud scream (the dress one reads as crying)
    roar: { eyes: 'open', brows: 'down', mouth: 'yell', lid: 'angry', lidK: .6, _set: 'yell' },     // triumphant shout
    sob: { eyes: 'open', brows: 'worried', mouth: 'wail', tears: 'well', lid: 'sad', _set: 'sad' },
    };
    STUDIO_X._ok = !!XF; STUDIO.EXTREMES = STUDIO_X; return STUDIO_X;
  };
  STUDIO.extremes = studioX;
  if (typeof ACT !== 'undefined' && ACT.mouthAt && !ACT._studioMouth) {
    const _m = ACT.mouthAt; ACT._studioMouth = true;
    ACT.mouthAt = (spec, t, face) => _m(spec, t, face && typeof face === 'object' && face._set ? face._set : face);
  }
  const XFACE = f => (typeof f === 'string' && studioX()[f]) || f;
  SHOTKIT.T = {
    giant_face:     card => ({ cam: (lt, A) => { const a = A[CAST1(card)]; if (!a) return CAM.base(); const z = W * .74 / Math.max(1, a.headW); return CAM.base({ x: a.headX, y: a.headY + a.headW * .05 + (.5 - .42) * H / z, z }); } }),   // head ~74 % of the width, hair top kept
    face_cu:        card => ({ on: CAST1(card), size: 'CU' }),
    mcu:            card => ({ on: CAST1(card), size: 'MCU' }),
    ms:             card => ({ on: CAST1(card), size: 'MS' }),
    full_body:      card => ({ on: CAST1(card), size: 'MWS' }),
    wide_establish: card => ({ on: CAST1(card), size: 'MWS', z: .82 }),
    two_shot:       card => ({ on: (card.cast || []).length > 1 ? [card.cast[0].id, card.cast[1].id] : CAST1(card), size: 'MS' }),
    group:          card => { const c = card.cast || []; return { on: c.length > 1 ? [c[0].id, c[c.length - 1].id] : CAST1(card), size: 'MWS' }; },
    low_angle:      card => ({ on: CAST1(card), size: 'MS', angle: 'eye', dy: -60 }),     // V15: flat, the camera sits a little lower
    high_overview:  card => ({ on: CAST1(card), size: 'WS', angle: 'eye' }),               // V15: flat wide (no keystone warp)
    crowd_ews:      card => ({ on: CAST1(card), size: 'EWS', angle: 'eye' }),
    ots:            card => { const c = card.cast || []; return { on: c[0] && c[0].id, size: 'MCU', ots: c[1] ? { id: c[1].id, side: -1 } : undefined, single: true }; },
    pov_hands:      card => ({ pov: { hands: (card.pov && card.pov.hands) || 'phone', id: (card.pov && card.pov.who) || 'pip', screen: card._screen }, cam: { x: CX, y: H * .4, z: 1 } }),
    screen_ui:      card => ({ cam: { x: CX, y: CY, z: 1 } }),
    insert_object:  card => ({ _insert: true }),
    showcase:       card => ({ _showcase: true }),
    title_card:     card => ({ on: CAST1(card), size: 'MWS', z: .85 }),
    transformation: card => ({ on: CAST1(card), size: 'MS' }),
    chase_track:    card => ({ _chase: true }),
    split_screen:   card => ({ _split: true }),
  };
  // V15 framing for body shots in V15 rooms (measured on the competitor's room shots, .work/study/sets_ref): the room fills
  // the frame, the floor line sits at ~80-92 % of the height (never 40 % of empty floor), the cast is centred, the
  // camera is level. feet = screen row of the floor line; z = zoom; span = widest cast distance the frame must hold.
  const V15FRAME = { wide_establish: { z: 1, feet: .8 }, title_card: { z: 1, feet: .8 }, group: { z: 1.12, feet: .8, fit: .84 },
                     full_body: { z: 1.4, feet: .86 }, two_shot: { z: 1.45, feet: .9, fit: .7 }, high_overview: { z: .92, feet: .78 },
                     crowd_ews: { z: .9, feet: .78 }, transformation: { z: 1.3, feet: .86 } };
  // with a big front piece (desk, counter, bed foot, cloth table) closer shots are framed by the face instead: the face
  // sits in the upper middle and the zoom is capped so the front piece covers at most the bottom ~28 % (competitor 20-35 %)
  const V15FACE = { two_shot: { face: .42, z: 1.45 }, full_body: { face: .42, z: 1.4 }, transformation: { face: .42, z: 1.3 },
                    ms: { face: .37, size: 'MS' }, low_angle: { face: .4, size: 'MS' }, mcu: { face: .35, size: 'MCU' } };
  const frontTop = sp => { let top = null; for (const it of sp.front || []) { const d = PARTS.sizeOf && PARTS.sizeOf(it.part) || [0, 0], w = (it.w ?? d[0]), h = (it.h ?? d[1]);
    if (w >= 600 && h > 0) { const y = FLOOR + (it.dy ?? 40) * U - h * U; top = top === null ? y : Math.min(top, y); } } return top; };
  SHOTKIT.v15 = (card, tplOut) => {
    const sp = SCENEKIT.specs[card.place] || {}, ids = (card.cast || []).map(c => c.id), cm = card.camera || {};
    if (sp.style !== 'v15' || (card.camera && card.camera.raw)) return tplOut;
    const FF = V15FACE[card.template], ft0 = frontTop(sp);
    if (FF && ft0 !== null && ids.length) {
      // the front piece covers the legs, never the chest: for short characters (kids, Button) or wide two-shots the
      // piece is drawn lower for this shot (frontSink), unless the hero object rests on it
      const face = cm.face ?? FF.face, rests = card.object && card.object.at && card.object.at !== 'hand';
      const est = (card.cast || []).map(c => { const p = spotOf(card.place, c.at || 'hero'); return { x: p[0] + (c.dx || 0) * U, hy: p[1] - (CP.headOffset ? CP.headOffset(c.id, S0 * (c.s || 1)) : 330 * U), w: S0 * (CP.scaleOf ? CP.scaleOf(c.id) : 1) }; });
      let ze = cm.z ?? FF.z ?? 1.8;
      if (est.length > 1) { const xs = est.map(e => e.x); ze = Math.min(ze, W * .78 / Math.max(1, Math.max(...xs) - Math.min(...xs) + Math.max(...est.map(e => e.w)) * 1.7)); }
      const hy = est.reduce((t, e) => t + e.hy, 0) / Math.max(1, est.length), need = ((cm.frontLine ?? .72) - face) * H / Math.max(.9, ze);
      const sink = rests || cm.frontSink === 0 ? 0 : clamp(need - (ft0 - hy), 0, 300 * U);
      const ft = ft0 + sink;
      return Object.assign({}, tplOut, { on: undefined, size: undefined, _frontSink: sink, cam: (lt, A) => {
      const as = ids.map(i => A[i]).filter(Boolean); if (!as.length) return CAM.base();
      const fx = as.reduce((t, a) => t + a.headX, 0) / as.length, fy = as.reduce((t, a) => t + a.headY, 0) / as.length;
      let z = cm.z ?? FF.z ?? CAM.frame(as[0], FF.size).z;
      if (as.length > 1) { const xs = as.map(a => a.headX), pad = Math.max(...as.map(a => a.headW || S0)) * 1.7; z = Math.min(z, W * .78 / Math.max(1, Math.max(...xs) - Math.min(...xs) + pad)); }
      const room = (ft - fy);
      if (room > 0) z = Math.min(z, ((cm.frontLine ?? .72) * H - face * H) / room);   // front piece top at >= 72 % of the height
      z = Math.max(.9, z);
      const half = W / 2 / z, rw = (sp.width ?? 1400) * U / 2;
      const x = clamp(fx + (cm.dx || 0) * U, CX - rw + half, CX + rw - half), y = fy - (face * H - CY) / z + (cm.dy || 0) * U;
      return CAM.base({ x, y, z });
    } });
    }
    const F = V15FRAME[card.template];
    if (!F) return tplOut;
    return Object.assign({}, tplOut, { on: undefined, size: undefined, cam: (lt, A) => {
      const as = ids.map(i => A[i]).filter(Boolean);
      const xs = as.map(a => a.headX), x0 = xs.length ? Math.min(...xs) : CX, x1 = xs.length ? Math.max(...xs) : CX;
      const pad = as.length ? Math.max(...as.map(a => a.headW || S0)) * 1.6 : 0;
      let z = cm.z ?? F.z; if (F.fit && as.length > 1) z = Math.min(z, W * F.fit / Math.max(1, x1 - x0 + pad));
      z = Math.max(.85, z);
      const half = W / 2 / z, room = (sp.width ?? 1400) * U / 2;      // keep the frame inside the drawn room
      const x = clamp((x0 + x1) / 2 + (cm.dx || 0) * U, CX - room + half, CX + room - half);
      const feet = cm.feet ?? F.feet, y = FLOOR - (feet * H - CY) / z + (cm.dy || 0) * U;
      return CAM.base({ x: isFinite(x) ? x : CX, y, z });
    } });
  };
  SHOTKIT.names = () => Object.keys(SHOTKIT.T);
  const BEAT = { hook: 'hook', premise: 'premise_reveal', setup: 'dialogue', escalation: 'escalation', joke: 'joke', reaction: 'reaction', reveal: 'realization',
                 cta: 'cta', payoff: 'triumph', loop: 'loop', transition: 'dialogue', power: 'power', threat: 'threat', sad: 'sad', shock: 'shock', chase: 'chase' };

  // =====================================================================================
  //  STUDIO.build(PLAN) -> SHOTS: cards in, shots out (timing from the voice, everything else from the card)
  // =====================================================================================
  const wordsLower = () => _WORDS.map(w => _norm(w.w));
  // a time reference: number (seconds) | 'word' (next occurrence at/after `from`) | { line, word } | { word, n }
  STUDIO.time = (ref, from = 0) => {
    if (typeof ref === 'number') return ref;
    if (typeof ref === 'string') { const k = _norm(ref), ws = _WORDS.filter(w => _norm(w.w) === k && w.s >= from - 1e-3); if (!ws.length) throw new Error('STUDIO: word "' + ref + '" not found after ' + from.toFixed(2) + ' s'); return ws[0].s; }
    if (ref && ref.line !== undefined) { const ws = _WORDS.filter(w => w.line === ref.line); const w = ws[ref.word < 0 ? ws.length + ref.word : (ref.word || 0)]; if (!w) throw new Error('STUDIO: no word ' + JSON.stringify(ref)); return w.s; }
    if (ref && ref.word) return at(ref.word, ref.n || 1);
    throw new Error('STUDIO: bad time ' + JSON.stringify(ref));
  };
  // value with keyframes: number | [[t, v], ...] (shot-local seconds)
  const KV = (v, lt) => Array.isArray(v) && Array.isArray(v[0]) ? kf(lt, v) : v;
  const kvObj = (o, lt) => {
    const r = {}; for (const k in o || {}) r[k] = KV(o[k], lt);
    // V16: a prop inside a prop as data ("inside": "starNote" opens the egg onto a star)
    if (typeof r.inside === 'string' && typeof PROP !== 'undefined' && PROP[r.inside]) { const nm = r.inside, io = r.insideOpts || {}; r.inside = (c, w) => PROP[nm](Object.assign({ t: lt }, io))(c, w); }
    return r;
  };
  const spotOf = (place, name) => { const S = SPOTS(place); if (Array.isArray(name)) return [CX + name[0] * U, FLOOR]; return S[name] || S.hero || S.center || [CX, FLOOR]; };
  const actorsOf = (card, lt) => (card.cast || []).map(c => {
    const p = spotOf(card.place, c.at || 'hero');
    const x0 = p[0] + (c.dx || 0) * U, prm = Object.assign({}, c.params || {});
    if (prm.toDx !== undefined) { prm.to = x0 + prm.toDx * U; delete prm.toDx; }        // clips that travel: a distance, not a world x
    const o = { x: x0, y: p[1], face: c.face || 'happy', flip: !!c.flip, do: c.do ? c.do.map(([tt, nm, q]) => { const r = Object.assign({}, q || {}); if (r.toDx !== undefined) { r.to = x0 + r.toDx * U; delete r.toDx; } return [tt, nm, r]; }) : [[0, c.clip || 'idle', prm]], speaks: c.speaks === false ? undefined : 'auto' };
    if (c.faces) o.faces = c.faces.map(([tt, f]) => [tt, XFACE(f)]); if (c.look) o.look = c.look; if (c.s) o.s = S0 * c.s;
    o.face = XFACE(c.face || 'happy'); if (c.speaks === false) o.speaks = undefined;
    // V16 continuity: object.handoff [[t, holder], ...] moves the object from hand to hand inside the shot (the theft
    // reads in one view: the owner's hand empties as the thief's fills); object.from = it appears at t
    const ob = card.object, holder = ob && STUDIO.holderAt(card, lt);
    // V16: without an authored hand, the object goes in the hand toward the other character (the near hand, inside the frame)
    let hand = ob && ob.hand;
    if (ob && !hand && STUDIO.plan && STUDIO.plan.v16 && (card.cast || []).length > 1) {
      const me = spotOf(card.place, c.at || 'hero')[0] + (c.dx || 0) * U, oth = (card.cast || []).filter(q => q.id !== c.id).map(q => spotOf(card.place, q.at || 'hero')[0] + (q.dx || 0) * U);
      const toward = oth.length ? Math.sign(oth.reduce((s, x) => s + x, 0) / oth.length - me) : 0; if (toward) hand = (toward > 0) !== !!c.flip ? 'R' : 'L';   // the rig's 'R' hand is on screen right when not flipped
    }
    if (ob && ob.at === 'hand' && holder === c.id && !(ob.until !== undefined && lt >= ob.until) && !(ob.from !== undefined && lt < ob.from)) {
      o.hold = { hand: hand || 'R', front: true, follow: .2, draw: cc => !_HIDE('props') && PROP[ob.prop] && PROP[ob.prop](Object.assign({ t: lt }, kvObj(ob.opts, lt)))(cc, (ob.w || 100) * U) };
    }
    if (STUDIO.plan && STUDIO.plan.v16 && STUDIO.v16actor) STUDIO.v16actor(card, c, o, lt, { s0: card._s0 || 0, s1: card._s1 || 99, posOf: id => { const m = (card.cast || []).find(q => q.id === id); return m ? spotOf(card.place, m.at || 'hero')[0] + (m.dx || 0) * U : null; } });
    return ACT.make(c.id, o);
  });
  STUDIO.holderAt = (card, lt) => { const ob = card.object; if (!ob) return null; let h = ob.holder || (card.cast && card.cast[0] && card.cast[0].id); for (const [tt, who] of ob.handoff || []) if (lt >= tt) h = who; return h; };
  const objWorld = (card) => { const ob = card.object; if (!ob || ob.at === 'hand' || ob.at === 'follow') return null; const p = spotOf(card.place, ob.at || 'hero'); return [p[0] + (ob.dx || 0) * U, p[1] - (ob.dy || 0) * U]; };
  // graphics + vfx -> draw calls (screen pass gets world anchors; ui pass is after the keystone)
  const headPt = (An, cam, id, k = .55) => An[id] ? toScreen(cam, An[id].headX, An[id].headY - An[id].headW * k) : [CX, H * .3];
  function screenPass(card, ctx, lt, t, An, cam, ow) {
    if (!_HIDE('vfx')) for (const v of card.vfx || []) {
      const t0 = v.at ?? 0, who = v.who || CAST1(card);
      const P = v.x !== undefined ? [v.x * W, v.y * H] : (v.onObject && ow) ? toScreen(cam, ow[0], ow[1] - (card.object.w || 100) * U * .6) : (An[who] ? toScreen(cam, An[who].headX, An[who].headY + An[who].headW * (v.k ?? .9)) : [CX, H * .45]);
      switch (v.type) {
        case 'sparks': FX.sparks(ctx, lt, { t0, x: P[0], y: P[1], n: v.n || 22, spread: TAU, colors: v.colors || ['#FFD23F', '#FFFFFF'] }); break;
        case 'rings': FX.rings(ctx, lt, { t0, x: P[0], y: P[1], r1: (v.r || 300) * U, n: v.n || 2, col: v.color || '#FFD23C' }); break;
        case 'confetti': FX.confetti(ctx, lt, { kind: v.kind || 'burst', t0, x: P[0], y: P[1] - 200 * U, n: v.n || 40 }); break;
        case 'poof': FX.poof(ctx, lt, { t0, x: P[0], y: P[1], r: (v.r || 150) * U, hold: v.hold ?? .12 }); break;
        case 'speedLines': { const Q = (v.kind || 'radial') === 'radial' && An[who] && v.k === undefined ? toScreen(cam, An[who].headX, An[who].headY) : P; const r0 = An[who] ? An[who].headW * (cam.z || 1) * .62 : W * .3; FX.speedLines(ctx, lt, { kind: v.kind || 'radial', x: Q[0], y: Q[1], angle: v.angle || 0, alpha: v.alpha ?? .5, inner: v.inner ?? r0 }); break; }
        case 'motes': FX.motes(ctx, t, { n: v.n || 24, kind: v.kind || 'sparkle', col: v.color || '#FFF4C2' }); break;
        case 'impact': FX.impactFrame(ctx, lt, { t0, kind: 'burst' }); break;
        case 'coins': FX.coins(ctx, lt, { kind: 'burst', t0, x: P[0], y: P[1], n: v.n || 10, floor: H }); break;
        case 'glow': FX.glow(ctx, t, { x: P[0], y: P[1], r: (v.r || 380) * U, col: v.color || '#FFE9A8', alpha: v.alpha ?? .5 }); break;
        case 'explosion': FX.explosion(ctx, lt, { t0, x: P[0], y: Math.max(P[1], H * .2), size: (v.r || 170) * U, flash: false }); break;
        case 'afterimage': { const all = actorsOf(card, lt), spec = all.find(a => a.id === (v.who || (card.cast[0] || {}).id)); if (!spec) break; for (let j = 4; j >= 1; j--) { const tt = Math.max(0, lt - j * (v.gap ?? .07)); const e = ACT.eval(spec, tt, t); ctx.save(); applyCam(ctx, cam, 1); ctx.globalAlpha = .12 * (5 - j); CP.draw(ctx, Object.assign({}, e.opts, { face: e.opts.face })); ctx.restore(); } break; }
        case 'cracks': FX.cracks(ctx, lt, { t0, x: P[0], y: P[1], r: (v.r || 260) * U }); break;
        case 'beam': { const e = An[who] ? [0, 1].map(s => toScreen(cam, An[who].headX + (s ? 1 : -1) * An[who].headW * .19 + An[who].headW * .08, An[who].headY + An[who].headW * .06)) : [[CX, H * .4]]; for (const p of e) FX.beam(ctx, lt, { t0, t1: v.until, x0: p[0], y0: p[1], x1: (v.tx ?? 1.05) * W, y1: p[1] + (v.dy ?? .06) * H, col: v.color || '#C58BFF', w: (v.w || 30) * U * (cam.z || 1) * .7 }); break; }
      }
    }
    if (!_HIDE('graphics')) for (const g of card.graphics || []) {
      const t0 = g.at ?? 0;
      if (g.type === 'word') FX.word(ctx, lt, { text: g.text, t0, x: CX + (g.dx || 0) * U, y: Math.max(.2, g.y ?? .2) * H, size: (g.size || 124) * U, style: g.style || 'yellow', burst: g.burst ?? true, tilt: g.tilt ?? -.1 });
      else if (g.type === 'symbol') { const id = g.who || CAST1(card); if (An[id]) { const [x, y] = headPt(An, cam, id, g.kind === 'tears' && STUDIO.plan && STUDIO.plan.v16 ? .42 : .55); FX.symbol(ctx, lt, { kind: g.kind, t0, x, y, s: An[id].headW * (cam.z || 1), dur: g.dur || .9 }); } }
    }
    if (STUDIO.plan && STUDIO.plan.v16 && STUDIO.v16screen && !_HIDE('vfx')) STUDIO.v16screen(card, ctx, lt, t, An, cam, { s0: card._s0 || 0, s1: card._s1 || 99, ow, actors: actorsOf(card, lt) });
  }
  function uiPass(card, ctx, lt) {
    if (_HIDE('ui')) return;
    for (const g of card.graphics || []) {
      const t0 = g.at ?? 0, l = lt - t0, y = (g.y ?? .18) * H;
      if (g.type === 'tag') UI.rarityTag(ctx, l, { rarity: g.rarity, x: CX, y, sub: g.sub, out: g.out });
      else if (g.type === 'label') UI.label(ctx, l, { x: CX + (g.dx || 0) * U, y, text: g.text, style: g.style || 'pill', col: g.color, size: (g.size || 48) * U, icon: g.icon });
      else if (g.type === 'notify') UI.notify(ctx, l, { text: g.text, icon: g.icon, kind: g.kind || 'info', y });
      else if (g.type === 'day') UI.dayCard(ctx, l, { day: g.day, dots: 5, today: g.day });
      else if (g.type === 'subscribe') UI.subscribeGag(ctx, l, { x: CX, y: (g.y ?? .2) * H, w: W * .64, h: H * .075, press: g.press ?? .55 });
      else if (g.type === 'comments') UI.commentSheet(ctx, l, { x: W * (g.x ?? .08), y: H * (g.y ?? .05), w: W * (g.w ?? .84), h: H * (g.h ?? .27), comments: g.comments || [], typing: { user: '@You', text: g.word || 'EGG', t0: .5, cps: 8, post: true } });
      else if (g.type === 'alarm') UI.alarm(ctx, l, { text: g.text || 'WARNING', y });
      else if (g.type === 'speech') UI.speech && UI.speech(ctx, l, { x: (g.x ?? .5) * W, y, text: g.text, tail: g.tail || 'down' });
      else if (g.type === 'speedCheck') UI.speedCheck(ctx, l, Object.assign({ x: CX, y, w: W * .62 }, g.opts || {}));
    }
  }
  // the shot for one card
  function cardShot(card, t0, t1, place) {
    const tpl = SHOTKIT.T[card.template]; if (!tpl) throw new Error('STUDIO: unknown template ' + card.template + ' (card ' + card.id + ')');
    const beat = BEAT[card.purpose] || 'dialogue';
    const camMove = card.camera || {};
    const build = (lt, t) => {
      const actors = actorsOf(card, lt), T = (STUDIO.plan && STUDIO.plan.v16 && STUDIO.v16frame ? STUDIO.v16frame : SHOTKIT.v15)(card, tpl(card)), ow = objWorld(card);
      // V16: the framing is decided by where the cast stands at the START of the shot and then holds (a knock-back or a
      // hop must move against a still frame, not drag the camera with it); chase_track keeps tracking
      if (STUDIO.plan && STUDIO.plan.v16 && typeof T.cam === 'function' && card.template !== 'chase_track' && !(card.camera && card.camera.follow) && typeof _st_anchor === 'function') {
        const f0 = T.cam, a0 = actorsOf(card, 0), A0 = {};
        for (const a of a0) { try { A0[a.id] = _st_anchor(a, ACT.eval(a, 0, t - lt)); } catch (err) { } }
        T.cam = (l, A) => f0(l, Object.assign({}, A, A0));
      }
      const u = Object.assign({ set: place, setO: Object.assign({}, card.setO || {}, T._frontSink ? { frontSink: T._frontSink } : {}, card._behind ? { behind: card._behind } : {}), actors, light: card.light, env: card.env || (SCENEKIT.specs[place] && SCENEKIT.specs[place].env) || { sat: 1, contrast: 1.02, bright: 1 } }, T);
      // E3: a room with a front piece: lower the eye line on body shots so the piece's top lands at ~65-75 % of the height
      const spec = SCENEKIT.specs[place] || {}, hasFront = spec.style !== 'v15' && !!((spec.front || []).length || spec.base);
      const lowerBy = { wide_establish: 180, two_shot: 170, group: 180, full_body: 170, ms: 110, low_angle: 90, title_card: 180 }[card.template];
      let autoDy = hasFront && lowerBy && camMove.dy === undefined ? -lowerBy : 0, autoDx = 0;
      // E2: a held hero object stays in frame: shift a close camera half-way toward the hand that holds it
      const obh = card.object && card.object.at === 'hand' && ['giant_face', 'face_cu', 'mcu', 'ms', 'low_angle'].includes(card.template) && camMove.dx === undefined;
      if (obh && actors.length) {
        const hid = card.object.holder || card.cast[0].id, ha = actors.find(a => a.id === hid);
        if (ha && typeof _handWorld === 'function') { try { const e = ACT.eval(ha, lt, t), hw = _handWorld(e.opts), hk = card.object.hand || 'R', hp = hw[ha.flip ? (hk === 'R' ? 'L' : 'R') : hk] || hw[hk];
          if (hp) autoDx = clamp((hp.p[0] - e.anchor.headX) * .45, -170 * U, 170 * U); } catch (err) { } }
      }
      if (camMove.dx || camMove.dy || autoDx || autoDy) { u.dx = (camMove.dx ?? 0) * U + autoDx; u.dy = (camMove.dy ?? 0) * U + autoDy * U; }
      // V15 flat camera: eye level, no dutch, no roll, no keystone. A card may still ask for a roll explicitly with
      // camera.allowTilt (logged by the scorecard), so the competitor's rare comic tilt stays possible but never default
      u.angle = 'eye';
      if (STUDIO.plan && STUDIO.plan.v16) { u.keyLight = false; u.calm = 0; }
      u.dutch = camMove.allowTilt && camMove.dutch ? camMove.dutch : 0;
      if (_HIDE('caption')) u.fx = Object.assign({}, u.fx || {}, { capHide: true });
      // V16: an insert of an object IN A HAND frames the holder's hand (hands taking or losing the object), not a spot
      if (T._insert && !ow && card.object && card.object.at === 'hand' && actors.length && typeof _handWorld === 'function') {
        const ob2 = card.object, ha = actors.find(a => a.id === STUDIO.holderAt(card, 0)) || actors[0];
        try { const e = ACT.eval(ha, Math.max(lt, .5), t - lt + Math.max(lt, .5)), hw = _handWorld(e.opts), hk = ob2.hand || 'R', hp = hw[ha.flip ? (hk === 'R' ? 'L' : 'R') : hk] || hw[hk];
          if (hp) { const w_ = (ob2.w || 100) * U, fr = ob2.frame ?? .42; u.cam = { x: hp.p[0] + (camMove.dx || 0) * U, y: hp.p[1] - w_ * .45 + (camMove.dy || 0) * U, z: W * fr / w_ * (1 + lt * (camMove.push ?? .05)) }; u.fx = { capY: H * .77 }; } } catch (err) { }
      }
      if (T._insert && ow) { const ow_ = (card.object.w || 100) * U, fr = card.object.frame ?? .42; u.cam = { x: ow[0] + (camMove.dx || 0) * U, y: ow[1] - ow_ * .65 + (camMove.dy || 0) * U, z: W * fr / ow_ * (1 + lt * (camMove.push ?? .05)) }; u.fx = { capY: H * .77 }; }   // object.frame = its share of the frame width
      if (card.template === 'screen_ui' || card.template === 'pov_hands') u.fx = Object.assign({ capY: H * .77 }, u.fx || {});
      if (T._showcase) { u.set = card.backdrop || 'backdrop_burst'; u.setO = Object.assign({}, u.setO, { behind: card._behind || card.place }); u.cam = { x: CX, y: CY, z: 1 }; u.actors = []; }
      if (T._chase && actors[0]) { const a = actors[0]; u.cam = l => CAMDIR.track(a, l, { frac: .5, lag: .06, lead: 3 }); }
      if (card.day) { u.day = card.day; u.dayO = Object.assign({ y: H * .165, x: W * .08 }, (card.scene && card.scene.dayO) || {}); }
      // EDITING (studio/library/edit_stats.json): push-in on ~60 % of shots, settle-in only on ~11 % (entries), punches on
      // ~39 % of shots at a median of ~2.8 % (one big hit per joke), no automatic impact zoom at the cut (it read as a
      // settle on every shot), shake only where a card asks for it
      const big = card.hit === true || ['joke', 'shock', 'payoff', 'power'].includes(card.purpose) && card.hit !== false;
      // punches land on coloured keywords INSIDE the shot, never in its first 0.22 s (a punch on the cut word reads as a
      // settle-in: that is how EP03 measured 65 % settles against the competitor's 11 %)
      const s0 = t - lt, CH = typeof CHUNKS !== 'undefined' ? CHUNKS : [];
      // V16: no punch-ins on shots with 2+ characters and only a gentle push (a punch pushed faces out of the frame edge)
      const v16multi = !!(STUDIO.plan && STUDIO.plan.v16 && (card.cast || []).length > 1);
      const hits = card.punch === false || v16multi ? [] : CH.filter(c => c.s - s0 > .22 && c.s < t1 - .08 && c.key >= 0).map((c, j) => [c.s - s0, big && j === 0 ? .07 : .026]);
      const still = card.purpose === 'reaction' || (t1 - t0) < .65 || card.template === 'screen_ui';   // V15: competitor pushes ~60 %; quick cuts and reactions hold
      u.style = Object.assign({ settle: camMove.settle ? (typeof camMove.settle === 'number' ? camMove.settle : .06) : 0, punchOn: 'none', punches: hits,
        push: camMove.push ?? (still ? 0 : v16multi ? .012 : undefined), impactMag: 0, roll: 0 }, u.style || {});
      if (v16multi && camMove.push === undefined) u.style.pushMax = 1.03;
      if (STUDIO.plan && STUDIO.plan.v16 && camMove.cutIn === undefined) u.cutIn = 0;   // V16: no automatic in-shot cut-in (read as a jump); cut on the word instead      // the automatic in-shot cut-in (x1.3 on the next word) cropped two-shots at the frame edge
      if (_HIDE('caption')) u.fx = Object.assign({}, u.fx || {}, { capHide: true });
      if (card.hit === true) u.style.impact = .02, u.style.impactMag = .09;
      if (STUDIO.plan && STUDIO.plan.v16 && !(card.vfx || []).some(v => v.type === 'shake')) u.fx = Object.assign({}, u.fx || {}, { shake: 0 });   // V16: no recipe shake
      // the object at a place (not in a hand)
      const ob = card.object;
      u.world = (ctx, l, tt, An) => {
        // V16: object.at 'follow' rides on a character without hands (the dog's mouth, a hat): offset from its head
        if (ob && ob.at === 'follow' && !_HIDE('props') && PROP[ob.prop] && An[ob.who] && !(ob.from !== undefined && l < ob.from)) {
          const a = An[ob.who]; ctx.save(); ctx.translate(a.headX + (ob.dx || 0) * U, a.headY + (ob.dy || 0) * U); PROP[ob.prop](Object.assign({ t: tt }, kvObj(ob.opts, l)))(ctx, (ob.w || 100) * U); ctx.restore();
        }
        if (ob && ob.at !== 'hand' && ob.at !== 'follow' && !_HIDE('props') && PROP[ob.prop] && !(ob.until !== undefined && l >= ob.until)) {
          ctx.save(); if (T._showcase) { SCREEN(ctx); ctx.translate(CX, H * .62); const s = pop(l, 0, .3); ctx.scale(s, s); } else ctx.translate(ow[0], ow[1]);
          PROP[ob.prop](Object.assign({ t: tt }, kvObj(ob.opts, l)))(ctx, (ob.w || 100) * U * (T._showcase ? 3.2 : 1)); ctx.restore();
        }
        if (card.shield && !_HIDE('vfx')) { const id = card.shield.who || CAST1(card); if (An[id]) FX.shield(ctx, tt, { t0: t0 + (card.shield.at ?? -1), x: An[id].x ?? An[id].headX, y: (An[id].y ?? FLOOR) - (An[id].height || 430 * U) * .52, r: (An[id].height || 430 * U) * .66, col: card.shield.color || '#5CB8FF', hits: (card.shield.hits || []).map(h => t0 + h) }); }
      };
      u.screen = (ctx, l, tt, An, cam) => screenPass(card, ctx, l, tt, An, cam, ow);
      u.ui = (ctx, l) => uiPass(card, ctx, l);
      if (!_HIDE('vfx') && (card.vfx || []).some(v => v.type === 'shake')) { const v = card.vfx.find(v => v.type === 'shake'); u.fx = Object.assign({}, u.fx || {}, { shake: CAM.shake(lt, v.at ?? 0, (v.amp || 14) * U, v.dur || .3) }); }
      const out = Object.assign(u, card.scene || {});
      if (out.angle !== 'eye') out.angle = 'eye';                  // a card's scene block cannot re-tilt the camera
      if (!(camMove.allowTilt)) { out.dutch = 0; out.style = Object.assign({}, out.style, { roll: 0 }); }
      if (out.cam && typeof out.cam === 'object' && out.cam.angle && out.cam.angle !== 'eye') out.cam = Object.assign({}, out.cam, { angle: undefined });
      if (_HIDE('caption')) out.fx = Object.assign({}, out.fx || {}, { capHide: true });
      return out;
    };
    const so = { tr: card.transition || 'cut' };
    if (card.template === 'split_screen') return shot(t0, t1, SHOTKIT.splitDraw(card, place, build), so);
    return beatShot(beat, t0, t1, build, so);
  }
  // split screen: the left and right halves are two cards' scenes, each framed on its own character
  const _sp = [];
  const _spBuf = i => { if (!_sp[i]) { _sp[i] = document.createElement('canvas'); _sp[i].width = W; _sp[i].height = H; } const x = _sp[i].getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); return _sp[i]; };
  SHOTKIT.splitDraw = (card, place, build) => (ctx, lt, t, info) => {
    const sides = card.split || [];
    for (let s = 0; s < 2; s++) {
      const sc = sides[s] || {}, c2 = Object.assign({}, card, { cast: sc.cast || [card.cast[s]].filter(Boolean), place: sc.place || place, template: 'ms' });
      const buf = _spBuf(s), bx = buf.getContext('2d');
      SCENE(bx, lt, t, Object.assign({ set: c2.place, actors: actorsOf(c2, lt), on: c2.cast[0] && c2.cast[0].id, cam: { on: c2.cast[0] && c2.cast[0].id, size: 'MS' }, env: { sat: 1, contrast: 1.02, bright: 1 } }, { fx: { capHide: true } }));
      SCREEN(ctx); ctx.drawImage(buf, W * .25, 0, W * .5, H, s * W * .5, 0, W * .5, H);
    }
    SCREEN(ctx); ctx.fillStyle = INK; ctx.fillRect(CX - 7 * U, 0, 14 * U, H); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(CX - 3 * U, 0, 6 * U, H);
    if (card.vs !== false) { const s = pop(lt, .05, .25); ctx.save(); ctx.translate(CX, H * .42); ctx.scale(s, s); text(ctx, 'VS', 0, 0, 150 * U, '#FFD23F', INK, 18 * U, LUCKY, 400); ctx.restore(); }
    return { ui: (c, l) => uiPass(card, c, l) };
  };
  // the whole plan
  STUDIO.build = function (PLAN) {
    STUDIO.plan = PLAN;
    for (const sp of PLAN.scenes || []) SCENEKIT.register(sp);
    if (!SETS.backdrop_burst) SCENEKIT.register({ id: 'backdrop_burst', kind: 'backdrop', style: 'burst', colors: ['#7A3CFF', '#3B1CA8'] });
    const cards = PLAN.cards || [], out = []; let prev = 0;
    const lead = ((PLAN.edit && PLAN.edit.lead) ?? 1) / FPS;
    const starts = cards.map(c => { const s0 = STUDIO.time(c.start, prev + lead); const s = Math.max(prev + 3 / FPS, typeof c.start === 'number' ? s0 : s0 - lead); prev = s; return s; });
    starts[0] = 0;
    const isRoom = id => { const s = SCENEKIT.specs[id]; return !!s && (s.kind || 'room') === 'room'; };
    let lastRoom = (cards.find(c => isRoom(c.place)) || {}).place;
    for (let i = 0; i < cards.length; i++) {
      if (isRoom(cards[i].place)) lastRoom = cards[i].place; else cards[i]._behind = lastRoom;
      const c = cards[i], t1 = i + 1 < cards.length ? starts[i + 1] : (PLAN.end ?? (typeof VO_DUR !== 'undefined' ? VO_DUR + .2 : starts[i] + 2));
      if (!SETS[c.place]) throw new Error('STUDIO: card ' + c.id + ' uses unknown place ' + c.place);
      c._s0 = starts[i]; c._s1 = t1;
      const s = cardShot(c, starts[i], t1, c.place); s.card = c.id; out.push(s);
    }
    STUDIO.cues = [];
    STUDIO.sound = PLAN.sound === 'on' ? 'on' : 'off';
    if (STUDIO.sound === 'on') for (let i = 0; i < cards.length; i++) for (const [name, off, g] of cards[i].sfx || []) STUDIO.cues.push([starts[i] + (off || 0), name, g ?? .6]);
    if (STUDIO.sound === 'on') for (let i = 0; i < cards.length; i++) for (const gr of cards[i].graphics || []) if (gr.type === 'word') STUDIO.cues.push([starts[i] + (gr.at || 0), 'pop', .45]); else if (gr.type === 'tag') STUDIO.cues.push([starts[i] + (gr.at || 0), 'stamp', .5]); else if (gr.type === 'day') STUDIO.cues.push([starts[i], 'dayCard', .7]);
    STUDIO.starts = starts;
    // the persistent counter: PLAN.counter = { label, icon, from (time ref), values: [[time ref, value], ...], x, y, align, hideDuring: [[ref, ref]] }
    if (PLAN.counter) {
      const C0 = PLAN.counter, f0 = STUDIO.time(C0.from ?? 0), vals = (C0.values || []).map(([r, v]) => [STUDIO.time(r) + (C0.lag ?? .1) - f0, v]);
      const hide = (C0.hideDuring || []).map(([a, b]) => [STUDIO.time(a), STUDIO.time(b)]);
      window.HUD = (ctx, t) => { if (_HIDE('hud') || t < f0 || hide.some(([a, b]) => t >= a && t < b)) return; UI.counter(ctx, t - f0, { icon: C0.icon || 'coin', label: C0.label, value: [[0, C0.start ?? 0], ...vals], x: (C0.x ?? .97) * W, y: (C0.y ?? .085) * H, align: C0.align || 'right', gold: C0.gold, scale: C0.scale ?? 1.2 }); };
    }
    window.STUDIO_CARDS = cards.map((c, i) => ({ id: c.id, t0: starts[i], template: c.template, place: c.place }));
    return out;
  };
})();
