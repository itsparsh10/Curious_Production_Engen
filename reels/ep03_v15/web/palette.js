// =====================================================================================
//  LOOK (v10.2): the Curious Patch colour direction system. Loaded after cast.js, before the sets.
//  EPISODE.look = 'A' | 'B' | 'C' (default 'C').
//    A  the v10.1 look, unchanged (every LOOK.c() returns the set's own colour, no environment treatment)
//    B  softer environment: the proposed set palette (quieter walls, lower-contrast floor pattern, fresher greens),
//       the set layer slightly desaturated and lower in contrast (secondary outlines soften with it). Cast unchanged.
//    C  B + hierarchy: a soft local key light on the subject and a gentle fall-off at the frame edges (applied to the
//       environment only), story objects get a dark separation rim and +25 % size, the golden collectible its own
//       outline colour, and a cool local backing behind a character that matches its own background (yellow Mina).
//  Colour language (internal art direction, reinforced by shape, symbol, motion and sound; never colour alone):
//    blue = Pip / the player; green = safety, completion; gold / yellow = discovery, reward, abilities;
//    red = immediate danger, damage; orange = heat, warning; purple = magic, mystery; cyan = checkpoints, safe
//    platforms, game UI; white / cream = neutral surfaces and visual rest.
//  Sets ask for colours by key: LOOK.c('bedroom.wall', '#FFC24D'). A scene can override any key: scene({ look: {...} }).
// =====================================================================================
const LOOK = (() => {
  const L = {};
  L.MEANING = { player: '#2863E8', safe: '#3FBF6A', reward: '#FFD447', danger: '#DB3729', heat: '#FF8A2A', magic: '#9B5CF0', checkpoint: '#43D4CC', neutral: '#FFF6E6' };
  L.CAST = { pip: '#2863E8', mom: '#F05F91', dad: '#26B77C', mina: '#FFC83D' };   // identity colours (reference; costumes keep their own)
  const SET_B = {
    'bedroom.wall': '#FFE1A0', 'bedroom.wallHi': '#FFF0C8', 'bedroom.ceil': '#E7AE68', 'bedroom.stars': 'rgba(255,255,255,.55)',
    'bedroom.floor': '#C58B5A', 'bedroom.floor2': '#AD744A', 'bedroom.curtain': '#91C95A', 'bedroom.scallop': '#91C95A',
    'bedroom.sky': '#78C8F4', 'bedroom.rug': '#9CCB6A',
    // kitchen: a cool pale-blue wall and a cool cream floor so green Dad and the orange basket separate (the v10.1
    // green wall matched Dad's shirt; the warm floor matched the basket)
    'kitchen.wall': '#CFE3EC', 'kitchen.wallDots': '#C2DAE6', 'kitchen.floor': '#E6DAC4', 'kitchen.floor2': '#D8CAB2', 'kitchen.tileA': '#E9A285', 'kitchen.tileB': '#F1BCA0',
    // bedroom wainscot: a muted teal stitched panel along the lower wall, the cool field behind heads and hands
    // (yellow Mina, the golden collectible, Mom's pink and the white sock all separate from it)
    'bedroom.wain': '#7DB9BE', 'bedroom.wainRail': '#FFF6E6',
    'hallway.wall': '#69BFD3', 'hallway.wallDots': '#6CC8DC', 'hallway.gridA': .45,
    'lava.main': '#DB3729', 'lava.deep': '#8E202A', 'lava.hot': '#FFA337', 'safe.platform': '#43D4CC',
    'gold': '#FFD447', 'gold.outline': '#994B16',
  };
  L.VARIANTS = {
    A: { set: {}, env: null, hier: false, propScale: 1 },
    B: { set: SET_B, env: { sat: .86, contrast: .93, bright: 1.0 }, hier: false, propScale: 1 },
    C: { set: SET_B, env: { sat: .86, contrast: .93, bright: 1.0 }, hier: true, propScale: 1.25 },
  };
  L.name = () => (typeof EPISODE !== 'undefined' && EPISODE.look) || 'C';
  L.v = () => L.VARIANTS[L.name()] || L.VARIANTS.C;
  L._scene = null;                                   // per-scene overrides (set by SCENE while it draws)
  L.c = (key, fallback) => { const o = L._scene ? L._scene[key] : undefined; if (o !== undefined) return o; const v = L.v().set[key]; return v !== undefined ? v : fallback; };
  L.on = () => L.name() !== 'A';
  // ---- environment treatment: the set layer only (called by SCENE after the set, before the cast) ----
  const _buf = [];
  const layer = i => { let c = _buf[i]; if (!c) { c = document.createElement('canvas'); c.width = W; c.height = H; _buf[i] = c; } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'copy'; x.filter = 'none'; return c; };
  // Grade only the environment layer. Keep skin, HUD and prop colours stable.
  const grades={livingRoom:[.86,.98,.97],classroom:[.82,.98,.97],backyard:[.87,1,.96],
    street:[.83,1,.97],schoolExterior:[.84,.99,.97],patchPark:[.82,1,.97],
    obby:[.88,1,.98],lava:[.91,1.03,.97],tycoon:[.81,.99,.98],
    hatchArena:[.84,1,.98],voidServer:[.92,1.02,1.04],skyIsland:[.82,1,.97]};
  L.envTreat = (ctx, o = {}) => {
    const v = L.v(), e = o.env === false ? null : Object.assign({}, v.env || {}, o.env || {});
    if (!v.env && !o.env) return;
    if(e && v.hier && grades[o.set] && !o.env){
      [e.sat,e.contrast,e.bright]=grades[o.set];
    }
    if(e && v.hier && o.setO?.lava && !o.env){
      const heat=clamp(o.setO.lava);
      e.bright=(e.bright??1)*(1-.055*heat);e.contrast=(e.contrast??1)+.055*heat;
    }
    if (!e || (e.sat === 1 && e.contrast === 1 && (e.bright ?? 1) === 1)) return;
    const c = layer(0), x = c.getContext('2d');
    x.drawImage(ctx.canvas, 0, 0);
    SCREEN(ctx); ctx.save(); ctx.globalCompositeOperation = 'copy';
    ctx.filter = `saturate(${e.sat ?? 1}) contrast(${e.contrast ?? 1}) brightness(${e.bright ?? 1})`;
    ctx.drawImage(c, 0, 0); ctx.restore(); ctx.filter = 'none';
  };
  // ---- hierarchy light (C): a soft key pool on the subject + edge fall-off, environment only ----
  //   focus: [sx, sy] screen point (the priority-one face / object), r: radius in px, k: strength 0..1
  L.keyLight = (ctx, focus, o = {}) => {
    if (!L.v().hier || o.keyLight === false || !focus) return;
    const k = (o.k ?? 1) * .75, r = o.r ?? Math.max(W, H) * .55;
    SCREEN(ctx); ctx.save();
    // edge fall-off: darker, a touch warm, away from the subject
    let g = ctx.createRadialGradient(focus[0], focus[1], r * .35, focus[0], focus[1], r * 1.25);
    g.addColorStop(0, 'rgba(40,24,40,0)'); g.addColorStop(1, `rgba(40,24,40,${.2 * k})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // key pool: a soft lift behind the subject (screen blend keeps it a light, not a white patch)
    ctx.globalCompositeOperation = 'screen';
    g = ctx.createRadialGradient(focus[0], focus[1], 0, focus[0], focus[1], r * .55);
    g.addColorStop(0, `rgba(255,236,205,${.16 * k})`); g.addColorStop(1, 'rgba(255,236,205,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  };
  // ---- local backing (C): a cool, darker soft field behind a character whose costume matches its wall ----
  //   back: { x, y (screen centre), rx, ry, col ('#5E86B8' cool blue by default), a }
  L.backing = (ctx, b) => {
    if (!L.v().hier || !b) return;
    SCREEN(ctx); ctx.save();
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 1); const col = b.col || '#5E86B8', a = b.a ?? .32;
    ctx.translate(b.x, b.y); ctx.scale(b.rx, b.ry);
    const g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g2.addColorStop(0, rgba(col, a)); g2.addColorStop(.65, rgba(col, a * .7)); g2.addColorStop(1, rgba(col, 0));
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
    ctx.restore();
  };
  // ---- story-object separation (C): draw a prop with a dark rim + soft contact shade, at +25 % size ----
  L.propScale = p => (L.v().propScale !== 1 && p.story) ? L.v().propScale : 1;
  L.rim = p => L.v().hier && p.story !== false && (p.story || p.rim);
  return L;
})();
window.LOOK = LOOK;
