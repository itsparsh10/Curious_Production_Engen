// ======================================================================
//  CURIOUS PATCH — CAST v7 (v5 faces + v7 body build)
//  Construction rebuilt from measured competitor frames (.work/frames v01–v13,
//  analysis/reference_sheets ref_01–13). Colours and clothing are the approved
//  v4 palette.
//
//  v7 body build (measured on .work/v7/ref/L6_427.png and L5_81.png):
//    - Arm = one rounded sleeve block; hand = one skin block exactly as wide as
//      the sleeve, flush on the same axis, straight cuff line on top, 0.77 x arm
//      width tall. Corner radius 0.15 x arm width. Arms 0.5-0.55u wide, as long
//      as the torso + 0.06u, top 0.04u above the torso top, slight A (0.12 rad).
//    - Outlines tinted: every body block is outlined in inkOf(its fill).
//      Face features stay near-black INK.
//    - Near-flat fills with plastic gloss: long + thin streak and a cap on the
//      left of each arm, streaks on legs and torso, a soft spot on the hand.
//
//  What v5 copies from the competitor (u = head width):
//    - One blocky Roblox build for everyone: torso ~1u x 1u, arms ~0.48u wide
//      and as long as the torso, legs ~0.9u. Kids are the same blocks drawn
//      smaller overall (BUILD.k), not squashed. Only the baby is stubby.
//    - Arms hang behind the torso, angled slightly out.
//    - No ears, no noses. Big face: kid eyes 0.27u wide with a thick ring,
//      adult eyes solid dark ovals 0.13u x 0.21u, brows 0.2u x 0.055u,
//      wide D-shaped open mouths with a teeth band and tongue.
//    - Hair is a helmet wider than the head, with side flaps down to half
//      the head, drippy bangs and lighter wavy texture strokes.
//    - (v5 soft gradient + side band shading is replaced by the v7 flat fill + gloss below.)
//
//  API:
//    CP.draw(ctx, { x, y, s, id | look, pose, face, t, flip, tilt, bob, over })
//      x, y = feet centre on the ground. s = ADULT head width in px; kid
//      builds come out smaller through BUILD[build].k.
//    CP.drawDog(ctx, { x, y, s, face, t, flip })
//    CP.headOffset(id, s)  px from feet up to the head centre
//    CP.totalHeight(id, s) total height in px
//    CP.halfWidth(id, s, pose) widest horizontal extent from centre
//    CP.scaleOf(id)        the BUILD.k for a character
// ======================================================================
(function (root) {
  const INK = '#2A1F24';
  const INK_SOFT = '#4B3A45';
  const DARK = '#211820';
  const MOUTH = '#4A1428', TONGUE = '#F4728F', TONGUE_HL = '#FFB3C4';

  const C = {
    pale:  '#F4EFE6', paleSh:  '#DCD3C6',
    fair:  '#F8DEC8', fairSh:  '#E3B99C',
    light: '#EFC6A7', lightSh: '#D49E7D',   // family skin: the warm peach Sparsh picked
    tan:   '#DDA880', tanSh:   '#BF835B',
    honey: '#CD9469', honeySh: '#AE7248',
    brown: '#A66C49', brownSh: '#844E30',
    deep:  '#8A5638', deepSh:  '#6B3D24',

    cobalt:  '#2F6BFF', sun:     '#FFC62E', coral:    '#FF5E7E', kelly:  '#22C46E',
    tang:    '#FF8A1F', grape:   '#8B4DFF', lilac:    '#B794FF', teal:   '#14B8A6',
    mint:    '#3EE0B4', magenta: '#FF3DA5', berry:    '#FF3B5C', aqua:   '#2ED3E6',
    navy:    '#22337D', cream:   '#FFF6E4', white:    '#FFFFFF', charcoal: '#383E58',
    khaki:   '#D6B47A', choc:    '#5E3420',
  };

  // ---------- colour helpers ----------
  function hex2rgb(h) {
    h = String(h || '#000000').replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb2hex(r, g, b) {
    const cl = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + cl(r) + cl(g) + cl(b);
  }
  function mix(a, b, t) {
    const [r1, g1, b1] = hex2rgb(a), [r2, g2, b2] = hex2rgb(b);
    return rgb2hex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
  }
  function rgba(hex, a) {
    const [r, g, b] = hex2rgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  }
  function rgb2hsl([r, g, b]) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hsl2hex([h, s, l]) {
    const f = n => {
      const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l);
      const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(c * 255).toString(16).padStart(2, '0');
    };
    return '#' + f(0) + f(8) + f(4);
  }
  // hue-shifted shadow: warm hues go amber, cool hues go plum, never grey
  function shade(hex, k = 0.2) {
    const [h, , l] = rgb2hsl(hex2rgb(hex));
    const anchor = (h > 0.08 && h < 0.20) ? '#B84A14' : '#261338';
    const [mh, ms, ml] = rgb2hsl(hex2rgb(mix(hex, anchor, Math.min(0.65, k * 1.15))));
    return hsl2hex([mh, Math.min(1, ms * 1.08 + 0.02), Math.max(0.04, Math.min(ml, l - k * 0.45))]);
  }
  function light(hex, k = 0.2) {
    return mix(hex, '#FFFDF2', Math.min(0.85, k * 1.25));
  }
  // same hue and saturation, HSL lightness lowered by k (for the near-flat body fills)
  function deepen(hex, k = 0.05) {
    const [h, s, l] = rgb2hsl(hex2rgb(hex));
    return hsl2hex([h, s, Math.max(0, l - k)]);
  }
  // Tinted outline: a dark shade of the block's own fill (competitor L5/L6, measured pairs:
  // #7CBCEB -> #33466B, #EDC9A9 -> #60453C, #CC9F7A -> #65453D, #624835 -> #341E1C, #415373 -> #242348).
  // Lightness = clamp(L x 0.55, 0.13, 0.32), saturation 0.2-0.4, hue nudged toward its shadow side
  // (warm -> red, green -> teal, blue -> indigo, pink -> plum). Greys and whites get a cool slate.
  const _ink = {};
  function inkOf(hex) {
    if (!hex || typeof hex !== 'string' || hex[0] !== '#') return INK;
    if (_ink[hex]) return _ink[hex];
    const [h, s, l] = rgb2hsl(hex2rgb(hex));
    const deg = h * 360;
    let H = deg, S;
    if (s < 0.08) { H = 235; S = 0.16; }
    else {
      H += deg < 70 ? -Math.min(14, deg * 0.5) : deg < 170 ? 10 : deg < 265 ? 14 : deg < 300 ? 4 : -8;
      S = Math.max(0.2, Math.min(0.4, 0.28 + 0.12 * s));
      if (deg < 50 && l > 0.55) S *= 0.78;          // skin: a little greyer, as measured
      if (l > 0.88) S = Math.min(S, 0.22);          // near-whites (silver hair, cream): a soft slate, not a colour
    }
    const L = Math.min(Math.max(0.13, Math.min(0.31, l * 0.55)), Math.max(0.05, l * 0.72));
    return (_ink[hex] = hsl2hex([((H + 360) % 360) / 360, S, L]));
  }

  // ---------- builds (fractions of head width u; k = overall size vs adult) ----------
  // v7 arm widths: L6_427 / L5_81 measure 0.55u (sleeve 172/321 and 125/234 px inside the outline,
  // + one line width); full-body shots 0.47-0.51u. Ours sit between, Mom one notch slimmer.
  const BUILD = {
    adult: { k: 1.00, tw: 1.00, th: 1.00, aw: 0.52, lh: 0.96 },
    dad:   { k: 1.04, tw: 1.06, th: 1.06, aw: 0.54, lh: 0.94 },
    mom:   { k: 1.00, tw: 1.00, th: 0.98, aw: 0.49, lh: 0.94 },   // v12/f_040: torso 1.04u, legs 0.98u
    elder: { k: 0.98, tw: 0.98, th: 0.94, aw: 0.49, lh: 0.82 },
    kid:   { k: 0.94, tw: 1.06, th: 1.00, aw: 0.53, lh: 0.94 },
    small: { k: 0.82, tw: 1.02, th: 0.95, aw: 0.51, lh: 0.86 },
    baby:  { k: 0.62, tw: 0.88, th: 0.70, aw: 0.44, lh: 0.42 },
  };
  // arm construction (fractions of arm width w, measured on L5_81 / L6_427)
  // v8: the arm hangs from the torso's top corner (no overlap), top = 0, hand ends just below the hem
  const ARM = { hand: 0.76, r: 0.15, top: 0.5, extra: 0.06, drop: 0.015 };
  // chin corners measured at 0.25-0.3u on the competitor (v10/f_110, v01/f_020)
  const HEAD_H = 0.92, HEAD_R = 0.27;

  // ---------- cast (approved v4 colours and clothing) ----------
  const CAST = {
    pip: {
      name: 'Pip', role: 'the curious one (9)', tag: '@PatchPlays', build: 'kid',
      skin: C.light, skinSh: C.lightSh, hair: 'bowl', hairCol: '#A8572A', cowlick: true,
      top: 'hoodie', shirt: C.cobalt, sleeve: C.cobalt, strings: C.white, emblem: 'patch', emblemCol: C.sun,
      pants: C.navy, shoes: C.white, sole: C.sun, shoeAccent: C.cobalt,
      eyes: 'googly', sleeves: 'long', freckles: true, freckleAlpha: 0.32
    },
    mina: {
      name: 'Mina', role: 'little sister (6)', tag: '@MinaBee', build: 'small',
      skin: C.light, skinSh: C.lightSh, hair: 'pigtails', hairCol: '#703F24', bobble: C.berry,
      top: 'hoodie', shirt: C.sun, sleeve: C.sun, strings: C.berry, emblem: 'strawberry',
      pants: '#FF70B0', shoes: C.white, sole: C.berry, shoeAccent: C.sun,
      eyes: 'googly', lashes: true, freckles: true, sleeves: 'long'
    },
    bean: {
      name: 'Bean', role: 'the baby', tag: '', build: 'baby',
      skin: C.light, skinSh: C.lightSh, hair: 'swirl', hairCol: '#854D2E',
      top: 'onesie', shirt: C.mint, sleeve: C.mint, pants: C.mint, shoes: C.mint, emblem: 'sun', emblemCol: C.sun,
      eyes: 'oval', eyeK: 1.15, sleeves: 'long', paci: C.coral, brow: 0.75
    },
    mom: {
      name: 'Mom', role: 'cozy chaos queen', tag: '@MomSquadHQ', build: 'mom',
      skin: C.light, skinSh: C.lightSh, hair: 'bun', hairCol: '#8A4426', scrunchie: C.sun,
      top: 'cardigan', shirt: C.coral, sleeve: C.coral, inner: C.cream, locket: C.sun,
      pants: '#5562E6', shoes: C.sun, sole: '#FF9F1C', slippers: 'duck',
      eyes: 'oval', eyeK: 0.92, lashes: true, lips: true, lipCol: '#E56D85', sleeves: 'long', brow: 0.85
    },
    dad: {
      name: 'Dad', role: 'noob-at-heart dad', tag: '@CoolDadMode', build: 'dad',
      // v10: own silhouette (swept quiff + square glasses), not the reference dad's flat top
      skin: C.tan, skinSh: C.tanSh, hair: 'quiff', hairCol: '#3A251B', glasses: '#2E5E4E', glassesSq: true,
      stache: true, stacheCol: '#5A3826', mouthK: 1.55, mouthH: 1.15, eyeY: 0.53, blushX: 0.35, browW: 1.3, browGap: 0.05,
      top: 'polo', shirt: C.kelly, sleeve: C.kelly, collar: C.white, belt: '#4A2C1D', buckle: C.sun,
      pants: C.khaki, shoes: C.white, sole: '#CFD4E2', shoeAccent: C.kelly, socks: C.kelly,
      watch: C.sun, eyes: 'oval', eyeK: 1.05, sleeves: 'long', brow: 1.2
    },
    nana: {
      name: 'Nana', role: 'speedrun grandma', tag: '@NanaKnitsFast', build: 'elder',
      skin: '#EEC8AC', skinSh: '#D2A284', hair: 'curls', hairCol: '#ECE8F7',
      top: 'cardigan', shirt: C.lilac, sleeve: C.lilac, inner: '#FFF0F6', brooch: C.berry, knit: true,
      pants: '#7A5BD6', shoes: '#FF8FB8', sole: C.white,
      glasses: '#E6A822', eyes: 'oval', eyeK: 0.88, lashes: true, lips: true, lipCol: '#DF7A96',
      sleeves: 'long', brow: 0.8, browCol: '#B9B1CB', browOutline: true
    },
    pops: {
      name: 'Pops', role: 'grandpa, retired legend', tag: '@PopsOG', build: 'elder',
      skin: '#E4BC9B', skinSh: '#C89874', hair: 'bald', hairCol: '#F3F0EA', cap: '#E9823A',
      beard: 'goatee',
      top: 'vest', shirt: C.teal, sleeve: C.white, inner: C.white, bowtie: C.berry,
      pants: '#55607E', shoes: '#5A3A28', sole: C.cream,
      eyes: 'oval', eyeK: 0.9, sleeves: 'long', brow: 1.05, browCol: '#E9E4DC', browOutline: true
    },
    leo: {
      name: 'Leo', role: 'best friend & rival', tag: '@LeoLevelUp', build: 'kid',
      skin: C.brown, skinSh: C.brownSh, hair: 'cap', hairCol: '#1E1416', capCol: C.grape,
      top: 'hoodie', shirt: C.tang, sleeve: C.tang, strings: C.white, emblem: 'pad', emblemCol: C.white, phones: '#A6F04A',
      pants: C.charcoal, shoes: '#A6F04A', sole: C.white, shoeAccent: C.grape,
      eyes: 'googly', sleeves: 'long'
    },
    bloom: {
      name: 'Ms. Bloom', role: 'the teacher', tag: '@MsBloomA+', build: 'mom',
      skin: C.honey, skinSh: C.honeySh, hair: 'bob', hairCol: '#291B26', pencil: true,
      top: 'cardigan', shirt: C.grape, sleeve: C.grape, inner: '#FFF3C4', brooch: '#FF4D4D', apple: true,
      pants: '#3B2A6E', shoes: '#FF4D7A', sole: C.white,
      glasses: C.sun, glassesBig: true, eyes: 'oval', eyeK: 0.9, lashes: true, lips: true, lipCol: '#D95B7A',
      sleeves: 'long', brow: 0.9
    },
    zoe: {
      name: 'Zoe', role: 'online friend', tag: '@ZoomZoe', build: 'kid',
      skin: C.light, skinSh: C.lightSh, hair: 'spacebuns', hairCol: C.aqua,
      top: 'jacket', shirt: C.magenta, sleeve: C.magenta, inner: C.white, emblem: 'star', emblemCol: C.sun,
      pants: '#B794FF', shoes: C.white, sole: C.aqua, shoeAccent: C.magenta,
      eyes: 'googly', lashes: true, lips: true, lipCol: '#F06A98', sleeves: 'long', browCol: '#167F91'
    },
    hollow: {
      name: 'h0llow', role: 'the silent mystery', tag: '@h0llow', build: 'kid',
      skin: '#18152B', skinSh: '#0E0B1D', hair: 'hood', hairCol: '#2E2B4A',
      top: 'hoodie', shirt: '#2E2B4A', sleeve: '#2E2B4A', strings: '#7CF7FF', emblem: 'glitch',
      pants: '#1E1C33', shoes: '#1E1C33', sole: '#7CF7FF',
      eyes: 'glow', sleeves: 'long', hollow: true, handCol: '#2E2B4A'
    },
    noob: {
      name: 'Noob', role: 'background players', tag: '', build: 'adult',
      skin: '#F8D43C', skinSh: '#E2B21C', hair: 'none',
      top: 'tee', shirt: '#2F7BFF', sleeve: '#F8D43C',
      pants: '#3BD16F', shoes: '#3BD16F',
      eyes: 'oval', eyeK: 0.82, noob: true, sleeves: 'none'
    },
  };

  // arm angles: positive swings the hand outward. front: draw arms over the torso
  const POSES = {
    idle:  { aL: 0.07, aR: 0.07 },
    wave:  { aL: 0.10, aR: 2.55 },
    cheer: { aL: 2.50, aR: 2.50 },
    point: { aL: 0.10, aR: 1.50 },
    shrug: { aL: 0.75, aR: 0.75 },
    hips:  { aL: 0.32, aR: 0.32 },
    think: { aL: 0.10, aR: 2.75, front: true },
    run:   { aL: 0.95, aR: -0.50, lL: 0.32, lR: -0.14 },
    hug:   { aL: 1.25, aR: 1.25 },
    jump:  { aL: 2.70, aR: 2.70, lL: 0.22, lR: 0.22 },
    sit:   { aL: 0.14, aR: 0.14, sit: true },
    cross: { aL: -0.30, aR: -0.30, front: true },
  };

  // Retain A for art review. B is the production model, C isolates the frames.
  const dadA = Object.freeze({...CAST.dad});
  const dadB = Object.freeze({...dadA, dadV3:true, glasses:'#48291E', eyeK:1.20,
    eyeY:.505, browGap:.112, browW:1.04, brow:.88, mouthK:1.72, blushX:.34, watch:'#F6B72D'});
  const dadVariants = Object.freeze({A:dadA,B:dadB,C:Object.freeze({...dadB,glasses:null})});
  CAST.dad = {...dadB};
  const FACES = {
    happy:   { eyes: 'open',   brows: 'neutral', mouth: 'happy' },
    grin:    { eyes: 'open',   brows: 'up',      mouth: 'grin' },
    laugh:   { eyes: 'happy',  brows: 'up',      mouth: 'laugh' },
    shock:   { eyes: 'wide',   brows: 'raise',   mouth: 'o' },
    sad:     { eyes: 'open',   brows: 'worried', mouth: 'frown', tears: 'well',   lid: 'sad' },
    cry:     { eyes: 'open',   brows: 'worried', mouth: 'sob',   tears: 'stream', lid: 'sad' },
    sob:     { eyes: 'closed', brows: 'worried', mouth: 'sob',   tears: 'stream' },
    angry:   { eyes: 'open',   brows: 'down',    mouth: 'teeth', redface: true,   lid: 'angry' },
    smug:    { eyes: 'half',   brows: 'raise1',  mouth: 'smirk' },
    love:    { eyes: 'heart',  brows: 'up',      mouth: 'grin' },
    starry:  { eyes: 'star',   brows: 'up',      mouth: 'laugh' },
    sleepy:  { eyes: 'closed', brows: 'neutral', mouth: 'small', zzz: true },
    wink:    { eyes: 'wink',   brows: 'up',      mouth: 'tongue' },
    worried: { eyes: 'open',   brows: 'worried', mouth: 'wavy',  sweat: true,    lid: 'sad', lidK: .55 },
    scheme:  { eyes: 'open',   brows: 'down',    mouth: 'grin',                  lid: 'angry', lidK: .8 },
    dizzy:   { eyes: 'dizzy',  brows: 'worried', mouth: 'wavy' },
    blank:   { eyes: 'open',   brows: 'neutral', mouth: 'flat' },
    smile:   { eyes: 'open',   brows: 'neutral', mouth: 'smile' },
    // v10 acting library: each reads with the sound off (brows + lids carry it, the mouth follows)
    curious:     { eyes: 'open', brows: 'raise1',  mouth: 'small' },
    suspicious:  { eyes: 'open', brows: 'down',    mouth: 'flat',  lid: 'angry', lidK: .55 },
    determined:  { eyes: 'open', brows: 'down',    mouth: 'flat',  lid: 'angry', lidK: .35 },
    relieved:    { eyes: 'happy', brows: 'worried', mouth: 'smile' },
    confused:    { eyes: 'open', brows: 'raise1',  mouth: 'wavy' },
    guilty:      { eyes: 'open', brows: 'worried', mouth: 'smile', lid: 'sad', lidK: .45, sweat: true },
    mischief:    { eyes: 'half', brows: 'down',    mouth: 'smirk' },
    panic:       { eyes: 'wide', brows: 'worried', mouth: 'wail',  sweat: true },
    disappointed:{ eyes: 'half', brows: 'neutral', mouth: 'flat' },
    embarrassed: { eyes: 'closed', brows: 'worried', mouth: 'wavy', redface: true },
    greedy:      { eyes: 'star', brows: 'down',    mouth: 'grin',  lid: 'angry', lidK: .4 },
    nervous:     { eyes: 'open', brows: 'worried', mouth: 'wavy',  lid: 'sad', lidK: .3 },
    overconfident:{ eyes: 'half', brows: 'up',     mouth: 'grin' },
    yell:        { eyes: 'open', brows: 'down',    mouth: 'yell',  redface: true, lid: 'angry' },
  };

  // ---------- geometry ----------
  function look(id) {
    if (typeof id === 'string') return CAST[id] || CAST.pip;
    return id || CAST.pip;
  }
  function poseOf(p) {
    return Object.assign({}, POSES.idle, typeof p === 'string' ? POSES[p] : (p || {}));
  }
  function geo(L, s, P) {
    const B = BUILD[L.build || 'adult'];
    // line width: 11 px on a 332 px head (L6_427), 7 px on 241 px (L5_81) -> 0.03u
    const u = s * B.k, lw = Math.max(1.5, u * 0.03);
    const legH = u * B.lh * (P && P.sit ? 0.45 : 1);
    const tW = u * B.tw, tH = u * B.th, armW = u * B.aw;
    const tY = -legH - tH + lw * 0.5;
    const hh = u * HEAD_H, hY = tY - hh + u * 0.05;
    // arm: top 0.04u above the torso top, hand end 0.06u below the hem (L5_81: arm as long as the torso,
    // starting above it). armH = whole arm length, ay = shoulder pivot, armL = pivot to the hand end.
    const armH = tH + u * ARM.extra;
    const ay = tY + u * ARM.drop, armL = armH - armW * ARM.top;   // joint to hand end
    const px = tW / 2;                              // shoulder hinge = the torso's top corner
    const handH = armW * ARM.hand;
    return { B, u, lw, legH, tW, tH, armW, armH, armL, ay, px, handH, tY, hh, hY };
  }
  // R6 shoulder joint: it sits INSIDE the arm block, half a width out from the torso side and half a
  // width below its top. Hanging, the arm is flush against the torso; swung or raised, its near corner tucks
  // behind the torso (arms are drawn first), so it never floats and never covers the shirt.
  function shoulder(g, side) {
    return { x: side * (g.px + g.armW * 0.5), y: g.ay + g.armW * 0.5 };
  }
  function scaleOf(id) {
    if (id === 'button') return 1;
    return BUILD[look(id).build || 'adult'].k;
  }
  function metrics(id, s) {
    if (id === 'button') return { headCenterOffset: s * 1.12, totalH: s * 1.68, k: 1 };
    const g = geo(look(id), s);
    return Object.assign(g, { headCenterOffset: -(g.hY + g.hh * 0.5), totalH: -g.hY + g.u * 0.32, k: g.B.k });
  }
  function headOffset(id, s) { return metrics(id, s).headCenterOffset; }
  function totalHeight(id, s) { return metrics(id, s).totalH; }
  function halfWidth(id, s, pose) {
    if (id === 'button') return s * 0.58;
    const L = look(id), P = poseOf(pose), g = geo(L, s, P);
    let m = Math.max(g.tW / 2, g.u * 0.66) + g.lw;
    const h = g.armL;
    for (const a of [P.aL, P.aR]) {
      const sh = shoulder(g, 1, a);
      for (const cx of [-g.armW / 2, g.armW / 2]) {
        for (const cy of [-g.armW * ARM.top, h]) m = Math.max(m, sh.x + cx * Math.cos(a) + cy * Math.sin(a) + g.lw);
      }
    }
    if (L.hair === 'pigtails') m = Math.max(m, g.u * 0.88);
    return m;
  }

  // ---------- primitives ----------
  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  // rounded rect with separate top and bottom corner radii (hand block: square-ish cuff, round fingertips)
  function rr4(ctx, x, y, w, h, rT, rB) {
    const m = Math.min(w / 2, h / 2);
    rT = Math.max(0, Math.min(rT, m)); rB = Math.max(0, Math.min(rB, m));
    ctx.beginPath();
    ctx.moveTo(x + rT, y);
    ctx.arcTo(x + w, y, x + w, y + h, rT);
    ctx.arcTo(x + w, y + h, x, y + h, rB);
    ctx.arcTo(x, y + h, x, y, rB);
    ctx.arcTo(x, y, x + w, y, rT);
    ctx.closePath();
  }
  function rrPath(p, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    p.moveTo(x + r, y);
    p.arcTo(x + w, y, x + w, y + h, r);
    p.arcTo(x + w, y + h, x, y + h, r);
    p.arcTo(x, y + h, x, y, r);
    p.arcTo(x, y, x + w, y, r);
    p.closePath();
  }

  // Soft-shaded block: diagonal gradient, right-side shade band, small gloss streak, ink outline.
  // o: flat, lk, dk, side, sideA, sideCol, shCol, noHL, hlX, hlY, hlW, hlL, hlA, after, ink
  function block(ctx, x, y, w, h, r, col, lw, o = {}) {
    ctx.save();
    rr(ctx, x, y, w, h, r);
    if (o.flat) {
      ctx.fillStyle = col;
    } else {
      const g = ctx.createLinearGradient(x, y, x + w * 0.45, y + h);
      g.addColorStop(0, light(col, o.lk ?? 0.12));
      g.addColorStop(0.55, col);
      g.addColorStop(1, shade(col, o.dk ?? 0.08));
      ctx.fillStyle = g;
    }
    ctx.fill();
    if (!o.flat || o.after) {
      ctx.save();
      rr(ctx, x, y, w, h, r);
      ctx.clip();
      if (!o.flat) {
        const sw = w * (o.side ?? 0.2);
        if (sw > 0) {
          const sc = o.sideCol || o.shCol || shade(col, 0.3);
          const gs = ctx.createLinearGradient(x + w - sw, 0, x + w, 0);
          gs.addColorStop(0, rgba(sc, 0));
          gs.addColorStop(0.45, rgba(sc, (o.sideA ?? 0.55) * 0.75));
          gs.addColorStop(1, rgba(sc, o.sideA ?? 0.55));
          ctx.fillStyle = gs;
          ctx.fillRect(x + w - sw, y, sw + 1, h);
        }
        if (!o.noHL) {
          ctx.globalAlpha = o.hlA ?? 0.4;
          ctx.fillStyle = '#FFFFFF';
          const hw = Math.max(2, w * (o.hlW ?? 0.08)), hl = h * (o.hlL ?? 0.32);
          rr(ctx, x + w * (o.hlX ?? 0.09), y + h * (o.hlY ?? 0.08), hw, hl, hw / 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      if (o.after) o.after();
      ctx.restore();
    }
    ctx.restore();
    if (lw > 0) {
      rr(ctx, x, y, w, h, r);
      ctx.lineWidth = lw;
      ctx.strokeStyle = o.ink || INK;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  // ---------- v7 body block: near-flat fill, plastic gloss, tinted outline ----------
  // Fill: flat colour with a very mild top-to-bottom ramp along the block (L6_427 sleeve: L .72 -> .66).
  // o: rT, rB (corner radii), lk, dk (ramp), gloss 'arm'|'leg'|'torso'|'hand'|'head'|null, glossLen,
  //    hlA (gloss alpha, ~.35 measured), ink (default inkOf(col)), after (drawn clipped inside)
  function gloss(ctx, kind, x, y, w, h, L, a) {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    const bar = (bx, by, bw, bh, al) => {
      if (bw <= 0.5 || bh <= 0.5) return;
      ctx.globalAlpha = al; rr(ctx, bx, by, bw, bh, Math.min(bw, bh) / 2); ctx.fill();
    };
    if (kind === 'arm' || kind === 'leg') {
      // L6_427 sleeve: a cap bar at the top, one long streak (0.1 w, ~60 % of the sleeve), a thin one beside it
      if (kind === 'arm') bar(x + w * 0.14, y + w * 0.07, w * 0.42, w * 0.075, a * 0.9);
      const y0 = y + (kind === 'arm' ? w * 0.2 : w * 0.12);
      bar(x + w * 0.13, y0, w * 0.1, Math.min(L * 0.6, L - (y0 - y) - w * 0.06), a);
      bar(x + w * 0.3, y0 + w * 0.08, w * 0.04, Math.min(L * 0.48, L - (y0 - y) - w * 0.2), a * 0.7);
    } else if (kind === 'torso') {
      // L6_427 torso: long thin streak near the left edge, a hairline one beside it
      bar(x + w * 0.065, y + h * 0.1, w * 0.042, h * 0.72, a * 0.95);
      bar(x + w * 0.13, y + h * 0.13, w * 0.016, h * 0.42, a * 0.7);
    } else if (kind === 'hand') {
      // small soft spot only
      ctx.globalAlpha = a * 0.55;
      ctx.beginPath(); ctx.ellipse(x + w * 0.24, y + h * 0.36, w * 0.09, h * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'head') {
      // L6_427: one soft vertical streak on the left cheek, beside the eye
      bar(x + w * 0.07, y + h * 0.47, w * 0.042, h * 0.3, a * 0.75);
    }
    ctx.restore();
  }
  function body(ctx, x, y, w, h, r, col, lw, o = {}) {
    const rT = o.rT ?? r, rB = o.rB ?? r;
    ctx.save();
    rr4(ctx, x, y, w, h, rT, rB);
    if (o.flat) ctx.fillStyle = col;
    else {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, light(col, o.lk ?? 0.025));
      g.addColorStop(0.5, col);
      g.addColorStop(1, deepen(col, o.dk ?? 0.045));
      ctx.fillStyle = g;
    }
    ctx.fill();
    if (o.gloss || o.after || o.side) {
      ctx.save();
      rr4(ctx, x, y, w, h, rT, rB);
      ctx.clip();
      if (o.side) {
        ctx.fillStyle = rgba(deepen(col, 0.12), o.sideA ?? 0.25);
        ctx.fillRect(x + w * (1 - o.side), y, w * o.side + 1, h);
      }
      if (o.gloss) gloss(ctx, o.gloss, x, y, w, h, o.glossLen ?? h, o.hlA ?? 0.35);
      if (o.after) o.after();
      ctx.restore();
    }
    ctx.restore();
    if (lw > 0) {
      rr4(ctx, x, y, w, h, rT, rB);
      ctx.lineWidth = lw;
      ctx.strokeStyle = o.ink || inkOf(col);
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }
  // tinted flat block for props on the body (scrunchie, buckle, cap patches)
  function bblock(ctx, x, y, w, h, r, col, lw, o = {}) {
    body(ctx, x, y, w, h, r, col, lw, Object.assign({ lk: 0.05, dk: 0.06 }, o));
  }

  function ell(ctx, x, y, rx, ry, fill, lw = 0, rot = 0, ink = INK) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.stroke(); }
  }
  function line(ctx, pts, lw, col = INK) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.lineWidth = lw;
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  function star(ctx, x, y, r, fill, lw = 0, rot = -Math.PI / 2, inner = 0.48) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 ? r * inner : r, a = rot + i * Math.PI / 5;
      if (i === 0) ctx.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
      else ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function heart(ctx, x, y, r, fill, lw = 0) {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.7, y - r * 1.2, x, y - r * 0.4);
    ctx.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(); }
    ell(ctx, x - r * 0.42, y - r * 0.28, r * 0.18, r * 0.12, 'rgba(255,255,255,0.75)', 0, -0.6);
  }
  function stitch(ctx, x, y, w, h, r, lw, col = 'rgba(255,255,255,0.88)') {
    ctx.save();
    ctx.setLineDash([lw * 1.5, lw * 1.2]);
    ctx.lineWidth = lw * 0.52;
    ctx.strokeStyle = col;
    rr(ctx, x, y, w, h, r);
    ctx.stroke();
    ctx.restore();
  }
  // Union of circles with one clean outer outline (no inner seams).
  function paintCircleUnion(ctx, circles, col, lw, drawInside, ink) {
    const U = new Path2D();
    for (const [cx, cy, rx, ry] of circles) {
      U.moveTo(cx + rx, cy);
      U.ellipse(cx, cy, rx, ry ?? rx, 0, 0, Math.PI * 2);
    }
    ctx.save();
    ctx.lineWidth = lw * 2.2;
    ctx.strokeStyle = ink || inkOf(col);
    ctx.lineJoin = 'round';
    ctx.stroke(U);
    ctx.fillStyle = col;
    ctx.fill(U, 'nonzero');
    if (drawInside) {
      ctx.save();
      ctx.clip(U, 'nonzero');
      drawInside();
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- chest emblems ----------
  function emblem(ctx, kind, cx, cy, u, lw, L) {
    if (kind === 'patch') {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.08);
      rr(ctx, -u * 0.19, -u * 0.165, u * 0.38, u * 0.36, u * 0.07);
      ctx.fillStyle = 'rgba(35,22,34,0.20)'; ctx.fill();
      block(ctx, -u * 0.19, -u * 0.185, u * 0.38, u * 0.36, u * 0.07, L.emblemCol, lw * 0.9, { noHL: true, side: 0.18 });
      stitch(ctx, -u * 0.15, -u * 0.145, u * 0.30, u * 0.28, u * 0.045, lw, '#9B5B00');
      star(ctx, 0, u * 0.0, u * 0.105, C.white, lw * 0.75);
      ctx.restore();
    } else if (kind === 'strawberry') {
      ctx.save();
      const sb = new Path2D();
      sb.moveTo(cx, cy + u * 0.16);
      sb.bezierCurveTo(cx - u * 0.19, cy + u * 0.02, cx - u * 0.16, cy - u * 0.13, cx, cy - u * 0.09);
      sb.bezierCurveTo(cx + u * 0.16, cy - u * 0.13, cx + u * 0.19, cy + u * 0.02, cx, cy + u * 0.16);
      sb.closePath();
      ctx.fillStyle = C.berry; ctx.fill(sb);
      ctx.save(); ctx.clip(sb);
      ell(ctx, cx - u * 0.055, cy - u * 0.03, u * 0.045, u * 0.075, 'rgba(255,255,255,0.25)', 0, -0.3);
      ctx.restore();
      ctx.lineWidth = lw * 0.85; ctx.strokeStyle = INK; ctx.stroke(sb);
      for (const [dx, dy] of [[-0.055, -0.02], [0.05, -0.025], [0, 0.045], [-0.032, 0.09], [0.05, 0.06]]) {
        ell(ctx, cx + dx * u, cy + dy * u, u * 0.012, u * 0.018, '#FFE89A');
      }
      star(ctx, cx, cy - u * 0.105, u * 0.068, C.kelly, lw * 0.65, -Math.PI / 2, 0.45);
      ctx.restore();
    } else if (kind === 'sun') {
      ctx.save(); ctx.strokeStyle = L.emblemCol; ctx.lineWidth = lw * 0.9; ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * u * 0.11, cy + Math.sin(a) * u * 0.11);
        ctx.lineTo(cx + Math.cos(a) * u * 0.16, cy + Math.sin(a) * u * 0.16);
        ctx.stroke();
      }
      ctx.restore();
      ell(ctx, cx, cy, u * 0.085, u * 0.085, L.emblemCol, lw * 0.75);
      ell(ctx, cx - u * 0.025, cy - u * 0.025, u * 0.026, u * 0.019, 'rgba(255,255,255,0.5)');
    } else if (kind === 'pad') {
      block(ctx, cx - u * 0.19, cy - u * 0.095, u * 0.38, u * 0.19, u * 0.085, L.emblemCol, lw * 0.8, { noHL: true, side: 0.15 });
      line(ctx, [cx - u * 0.115, cy, cx - u * 0.05, cy], lw * 0.8);
      line(ctx, [cx - u * 0.083, cy - u * 0.032, cx - u * 0.083, cy + u * 0.032], lw * 0.8);
      ell(ctx, cx + u * 0.07, cy - u * 0.022, u * 0.023, u * 0.023, C.berry);
      ell(ctx, cx + u * 0.118, cy + u * 0.024, u * 0.023, u * 0.023, C.cobalt);
    } else if (kind === 'star') {
      star(ctx, cx, cy, u * 0.13, L.emblemCol, lw * 0.8);
    } else if (kind === 'glitch') {
      ctx.save(); ctx.globalAlpha = 0.92;
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#FF3DF0' : '#7CF7FF';
        ctx.fillRect(cx - u * 0.19 + i * u * 0.03, cy - u * 0.11 + i * u * 0.064, u * (0.17 + (i % 3) * 0.065), u * 0.032);
      }
      ctx.restore();
    }
  }

  // ---------- limbs ----------
  // Drawn hanging down from (px, py), rotated by ang (local +y runs down the limb).
  // Legs: o.end = shoe colour on the far end (endK of the length), o.sole, o.accent, o.band (socks).
  // Arms (o.hand): see armWithHand.
  function limb(ctx, px, py, w, h, ang, col, lw, o = {}) {
    if (o.hand && o.end) return armWithHand(ctx, px, py, w, h, ang, col, lw, o);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    const top = o.top ?? 0, r = o.r ?? w * ARM.r;
    const y0 = -w * top, len = h + w * top;
    const eh = o.end ? h * o.endK : 0, ey = h - eh;
    const ink = inkOf(col), endInk = o.end ? inkOf(o.end) : ink;
    body(ctx, -w / 2, y0, w, len, r, col, lw, {
      gloss: o.noHL ? null : (o.gloss || (o.hand ? 'arm' : 'leg')), glossLen: len - eh - (o.band ? h * (o.band[1] - o.band[0]) : 0),
      hlA: o.hlA, ink,
      after: () => {
        if (o.topShade) {
          const g = ctx.createLinearGradient(0, y0, 0, h * 0.12);
          g.addColorStop(0, rgba(ink, 0.2));
          g.addColorStop(1, rgba(ink, 0));
          ctx.fillStyle = g;
          ctx.fillRect(-w, y0, w * 2, h * 0.12 - y0);
        }
        if (o.band) {
          const [b0, b1, bc, stripe] = o.band;
          ctx.fillStyle = bc;
          ctx.fillRect(-w, h * b0, w * 2, h * (b1 - b0));
          if (stripe) {
            ctx.fillStyle = stripe;
            ctx.fillRect(-w, h * (b0 + (b1 - b0) * 0.2), w * 2, h * (b1 - b0) * 0.2);
            ctx.fillRect(-w, h * (b0 + (b1 - b0) * 0.58), w * 2, h * (b1 - b0) * 0.2);
          }
          line(ctx, [-w / 2, h * b0, w / 2, h * b0], lw * 0.75, ink);
        }
        if (o.end) {
          const g = ctx.createLinearGradient(0, ey, 0, h);
          g.addColorStop(0, light(o.end, 0.04));
          g.addColorStop(1, deepen(o.end, 0.05));
          ctx.fillStyle = g;
          ctx.fillRect(-w, ey, w * 2, eh + w);
          if (o.accent) {
            ctx.fillStyle = o.accent;
            ctx.fillRect(-w, ey, w * 2, eh * 0.2);
          }
          if (o.sole) {
            const sh = eh * (o.soleK ?? 0.3);
            ctx.fillStyle = o.sole;
            ctx.fillRect(-w, h - sh, w * 2, sh + w);
            line(ctx, [-w / 2, h - sh, w / 2, h - sh], lw * 0.75, endInk);
          }
          // small toe-cap gloss
          ctx.save(); ctx.globalAlpha = 0.3; ctx.fillStyle = '#FFFFFF';
          rr(ctx, -w * 0.36, ey + eh * 0.28, w * 0.3, Math.max(1, eh * 0.14), eh * 0.07); ctx.fill();
          ctx.restore();
          line(ctx, [-w / 2, ey, w / 2, ey], lw * 0.9, endInk);
        }
      }
    });
    if (o.end && lw > 0) {
      // the shoe part of the outline in the shoe's own ink
      ctx.save();
      ctx.beginPath(); ctx.rect(-w, ey + lw * 0.5, w * 2, eh + w); ctx.clip();
      rr4(ctx, -w / 2, y0, w, len, r, r);
      ctx.lineWidth = lw; ctx.strokeStyle = endInk; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // v7 arm (L6_427 / L5_81): ONE rounded sleeve block + ONE skin block exactly as wide as the sleeve, on the
  // same axis (no lateral offset), drawn over the sleeve's bottom so its straight top edge is the cuff line.
  // Hand height o.handH (0.77 w); short sleeves: o.skinH = forearm + hand, still one flush skin block.
  // o.wr turns the hand block at the wrist; o.watch puts Dad's watch on the wrist.
  function armWithHand(ctx, px, py, w, h, ang, col, lw, o) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    const top = o.top ?? 0, r = o.r ?? w * ARM.r;
    const handH = Math.min(h * 0.95, o.handH ?? w * ARM.hand);
    const skinH = Math.min(h * 0.95, Math.max(handH, o.skinH ?? handH));
    const cuff = h - skinH, wristY = h - handH, wr = o.wr || 0;
    const skin = o.end, sInk = inkOf(skin);
    // sleeve: runs on under the skin block by one corner radius so its round bottom corners never show
    const sleeveLen = cuff + w * top + Math.max(r, w * 0.12) + lw;
    if (!o.skinOnly) body(ctx, -w / 2, -w * top, w, sleeveLen, r, col, lw, { gloss: o.noHL ? null : 'arm', glossLen: cuff + w * top, hlA: o.hlA });
    const rT = w * 0.035;
    const cuffShade = (y0) => {
      const g = ctx.createLinearGradient(0, y0, 0, y0 + w * 0.16);
      g.addColorStop(0, rgba(sInk, 0.14)); g.addColorStop(1, rgba(sInk, 0));
      ctx.fillStyle = g; ctx.fillRect(-w, y0, w * 2, w * 0.16);
    };
    const watch = (wy) => {
      if (!o.watch) return;
      const bh = w * 0.2;
      ctx.fillStyle = '#2E2A36'; ctx.fillRect(-w, wy, w * 2, bh);
      line(ctx, [-w, wy, w, wy], lw * 0.7, sInk); line(ctx, [-w, wy + bh, w, wy + bh], lw * 0.7, sInk);
    };
    const watchFace = (wy) => {
      if (!o.watch) return;
      bblock(ctx, -w * 0.19, wy - w * 0.04, w * 0.38, w * 0.28, w * 0.07, o.watch, lw * 0.75);
      ell(ctx, 0, wy + w * 0.1, w * 0.1, w * 0.1, C.white, lw * 0.45, 0, inkOf(o.watch));
    };
    if (wr && skinH > handH * 1.05) {
      // short sleeve + wrist turn: the forearm skin stays on the arm axis, the hand turns at the wrist
      body(ctx, -w / 2, cuff, w, wristY - cuff + r, 0, skin, lw, { rT, rB: r, gloss: null, ink: sInk, after: () => cuffShade(cuff) });
      ctx.save(); ctx.translate(0, wristY); ctx.rotate(wr);
      body(ctx, -w / 2, 0, w, handH, 0, skin, lw, { rT, rB: r, gloss: 'hand', ink: sInk, after: () => watch(0) });
      watchFace(0);
      ctx.restore();
    } else {
      ctx.save();
      if (wr) { ctx.translate(0, cuff); ctx.rotate(wr); ctx.translate(0, -cuff); }
      const wy = Math.max(cuff + w * 0.02, wristY);
      body(ctx, -w / 2, cuff, w, skinH, 0, skin, lw, {
        rT, rB: r, gloss: 'hand', ink: sInk, glossLen: skinH,
        after: () => { cuffShade(cuff); watch(wy); }
      });
      watchFace(wy);
      ctx.restore();
    }
    ctx.restore();
    return { wristY, handH };
  }

  function duckSlipper(ctx, x, y, a, legW, legH, lw) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    const yy = legH * 0.83;
    ell(ctx, -legW * 0.16, yy, legW * 0.055, legW * 0.065, INK);
    ell(ctx,  legW * 0.16, yy, legW * 0.055, legW * 0.065, INK);
    ell(ctx, -legW * 0.14, yy - legW * 0.025, legW * 0.02, legW * 0.02, C.white);
    ell(ctx,  legW * 0.18, yy - legW * 0.025, legW * 0.02, legW * 0.02, C.white);
    ell(ctx, -legW * 0.28, yy + legW * 0.06, legW * 0.06, legW * 0.035, 'rgba(255,105,130,0.5)');
    ell(ctx,  legW * 0.28, yy + legW * 0.06, legW * 0.06, legW * 0.035, 'rgba(255,105,130,0.5)');
    ell(ctx, 0, yy + legW * 0.1, legW * 0.17, legW * 0.075, '#FF9518', lw * 0.7);
    ctx.restore();
  }

  // ---------- main character ----------
  // Articulation (all optional, all angles in radians, 0 = the v5 rest pose):
  //   pose: { aL, aR (shoulders, + swings the hand outward), eL, eR (elbows, + bends the forearm up/inward),
  //           wL, wR (wrists), lL, lR (hips, + swings the foot outward/forward), kL, kR (knees, + bends the shin back),
  //           front (arms over the torso), sit }
  //   o.lean     whole-body lean at the hips (radians, + leans right)
  //   o.squash   squash/stretch around the feet: >0 squash, <0 stretch (e.g. .15 on a landing)
  //   o.headTurn -1..1 head yaw: features, hair and face slide toward the side it looks at, the far edge of
  //              the head shows a side band (3/4 view). The body stays front-on, as in the reference videos.
  //   o.headTilt head roll (radians), o.headNod pitch -1..1 (+ looks down: features slide down)
  //   o.look     [-1..1, -1..1] pupil direction (eye tracking); o.blink 0..1 lid close
  //   o.mouth    viseme override 'rest'|'a'|'e'|'o'|'m'|'wide' for lip sync (overrides the face's mouth)
  //   o.hold     { hand: 'R'|'L', draw: (ctx, size) => {...} } prop drawn in that hand (hand-to-object)
  function draw(ctx, o) {
    const L = Object.assign({}, (o.id === "dad" && dadVariants[o.dadVariant]) || CAST[o.id] || o.look || CAST.pip, o.over || {});
    const P = poseOf(o.pose);
    const F = Object.assign({}, FACES.happy, typeof o.face === 'string' ? FACES[o.face] : (o.face || {}));
    if (o.mouth) F.mouth = VISEME[o.mouth] || o.mouth;
    if (o.look) F.look = o.look;
    if (o.blink) F.blink = o.blink;
    const g = geo(L, o.s, P);
    const { u, lw, legH, tW, tH, armW, px, tY, hh, hY } = g;
    const t = o.t || 0;
    const bob = (o.bob ?? 0) * Math.sin(t * 6) * u * 0.02;
    const sq = o.squash || 0;

    const M0 = ctx.getTransform();
    ctx.save();
    ctx.translate(o.x, o.y + bob);
    if (o.flip) ctx.scale(-1, 1);
    if (o.tilt) ctx.rotate(o.tilt);
    if (sq) ctx.scale(1 + sq * 0.6, 1 - sq);
    L._ek = Math.min(1, g.B.tw);

    // 2. legs + shoes (drawn in the feet frame, before the lean, so feet stay planted)
    const legW = tW / 2;
    const hasShoe = L.shoes && (L.shoes !== L.pants || L.sole);
    const sneaker = !L.slippers && L.build !== 'baby' && !L.hollow && !L.noob;
    const shoeK = L.slippers ? 0.3 : L.build === 'baby' ? 0.22 : L.build === 'dad' ? 0.24 : 0.2;
    const lean = o.lean || 0;
    const legOpts = {
      r: legW * 0.15, topShade: true, hlA: 0.3,
      end: hasShoe ? L.shoes : null, endK: shoeK,
      sole: hasShoe ? L.sole : null, soleK: L.slippers ? 0.22 : 0.32,
      accent: sneaker ? L.shoeAccent : null,
      band: L.socks ? [1 - shoeK - 0.13, 1 - shoeK, C.white, L.socks] : null,
    };
    // hips sit at -legH; with a lean the hip point moves, the legs still reach the ground
    const hipX = Math.sin(lean) * legH * 0.15;
    // v10.1 planted feet: P.feet = { L: { x, y, plant }, R: {...} } gives each LOCAL leg's foot target as a WORLD
    // offset from o.x and a world y (the bottom of the shoe). The leg angle and its depth pitch are solved here,
    // after lean / squash / flip are known, so a planted foot cannot drift. The hip drops so the most upright
    // planted leg just touches the floor with its lowest rounded corner; any other planted leg shortens (pitch)
    // to meet its own target. P.crouch (0..1) lowers the hip on purpose (all planted legs fold toward camera).
    const solved = {}; let drop = 0;
    if (P.feet && !o.tilt) {
      const fl = o.flip ? -1 : 1, sx = 1 + sq * 0.6, sy = 1 - sq, r = legW * 0.15;
      const corner = a => (legW / 2 - r) * Math.abs(Math.sin(a)) + r * (1 - Math.cos(a));
      const tgt = {};
      for (const side of [-1, 1]) { const ft = P.feet[side < 0 ? 'L' : 'R']; if (ft) tgt[side] = { x: ft.x * fl / sx, y: (ft.y - o.y - bob) / sy, plant: !!ft.plant, lx: side * legW / 2 + hipX }; }
      // hip height above each planted target with a straight leg
      let best = null;
      for (const side of [-1, 1]) {
        const T = tgt[side]; if (!T || !T.plant) continue;
        const dx = clamp(T.lx - T.x, -legH * 0.9, legH * 0.9), a = Math.asin(dx / legH);
        const Y = legH * Math.cos(a) + corner(a) - T.y;           // hip height that puts this foot on its target
        if (best === null || Y < best) best = Y;      // v10.1: the hip must be low enough for EVERY planted leg (was the max)
      }
      if (best !== null) drop = legH - best * (1 - 0.44 * clamp(P.crouch || 0, 0, 1));
      else if (P.hipDrop) drop = P.hipDrop;
      for (const side of [-1, 1]) {
        const T = tgt[side]; if (!T) continue;
        const hipY = -legH + drop, dx = T.lx - T.x;
        // vertical reach from the hip to the target (planted: to the floor point incl. the corner; lifted: to the sole)
        let a = Math.atan2(dx, Math.max(1, T.y - hipY)), dv = T.y - hipY - (T.plant ? corner(a) : 0);
        a = Math.atan2(dx, Math.max(1, dv));
        const need = Math.hypot(dx, Math.max(1, dv));
        const len = clamp(need / legH, 0.56, 1);
        const q = len >= 0.999 ? 0 : Math.acos(len) / 0.82;     // depth() inverse: the leg folds toward the camera
        solved[side] = { a, q, need, plant: T.plant };
      }
    }
    if (drop) ctx.translate(0, drop);
    const _feetOut = {};
    const legs = () => {
      // the leg that is further back is drawn first
      const pq = side => solved[side] ? solved[side].q : (side < 0 ? (P.pL || 0) : (P.pR || 0));
      for (const side of (pq(-1) > pq(1) ? [1, -1] : [-1, 1])) {
        let a = side < 0 ? (P.lL || 0) : -(P.lR || 0);
        const k = side < 0 ? (P.kL || 0) : (P.kR || 0);
        const lx = side * legW / 2 + hipX;
        let q = side < 0 ? (P.pL || 0) : (P.pR || 0);
        if (solved[side]) { a = solved[side].a; q = solved[side].q; }
        const d = depth(q);
        { const m = ctx.getTransform(), hh2 = legH * d.len, fx = lx - Math.sin(a) * hh2, fy = -legH + Math.cos(a) * hh2;
          // miss: how far (px) a planted leg falls short of its floor target (the stance is wider than the leg can reach)
          const miss = solved[side] && solved[side].plant ? Math.max(0, solved[side].need - legH) * Math.abs(m.d) : 0;
          // sole (v10.2, QA): the lowest corner of the leg block (the axis end sits corner(a) above it on a tilted leg)
          // the contact is the rounded corner of the (tilted) block, the point the solver puts on the target; the sole face
          // a leg pitched toward the camera shows below it (endFace) is a depth cue, not contact; ty = the planted world point
          const rr = legW * 0.15, cn = (legW / 2 - rr) * Math.abs(Math.sin(a)) + rr * (1 - Math.cos(a));
          const fyS = m.b * fx + m.d * fy + m.f, sole = fyS + cn * Math.hypot(m.c, m.d);
          const pf = P.feet && P.feet[side < 0 ? 'L' : 'R'];
          _feetOut[side < 0 ? 'L' : 'R'] = { x: m.a * fx + m.c * fy + m.e, y: fyS, a, q, miss, sole, ty: pf && pf.plant ? pf.y : null }; }
        const h = legH * d.len, w = legW * d.wide;
        // per-foot override (o.over.shoeL / shoeR, LOCAL side): e.g. the golden sock on the one protected foot
        const so = L[side < 0 ? 'shoeL' : 'shoeR'];
        const lo = so ? Object.assign({}, legOpts, { end: so, sole: L.soleGlow || mix(so, '#FFFFFF', .35), accent: null, band: null, endK: Math.max(shoeK, .28) }) : legOpts;
        if (k) jointLimb(ctx, lx, -legH, w, h, a, k, L.pants, lw, lo, false);
        else limb(ctx, lx, -legH, w, h, a, L.pants, lw, lo);
        if (L.slippers === 'duck' && !P.sit && !k) duckSlipper(ctx, lx, -legH, a, w, h, lw);
        if (d.cap > 0.02 && !k) endFace(ctx, lx, -legH, a, w, h, d.cap, (hasShoe && (L.sole || L.shoes)) || L.pants, lw);
      }
    };
    // back hair is drawn behind everything, in the upper-body frame
    ctx.save();
    ctx.translate(hipX, -legH); ctx.rotate(lean); ctx.translate(0, legH);
    hairBack(ctx, L, u, hY, u, hh, lw, o);
    ctx.restore();
    legs();

    // upper body frame: lean pivots at the hips
    ctx.save();
    ctx.translate(hipX, -legH); ctx.rotate(lean); ctx.translate(0, legH);

    // hand-held prop, drawn at the hand of the arm that holds it
    const drawHold = () => {
      if (!o.hold || !o.hold.draw) return;
      // o.hold.world: the caller places the prop in WORLD space from the hand points (stage.js props): draw gets
      // (ctx in the frame CP.draw was called in, { L: { x, y, a }, R: {...} } hand points and angles in that frame)
      if (o.hold.world) {
        const inv = M0.inverse(), WP = {};
        for (const k of ['L', 'R']) { const h = handPos[k]; if (!h) continue; const p = inv.transformPoint(new DOMPoint(h.wx, h.wy)), q = inv.transformPoint(new DOMPoint(h.wx - Math.sin(h.wa) * 10, h.wy + Math.cos(h.wa) * 10)); WP[k] = { x: p.x, y: p.y, a: Math.atan2(-(q.x - p.x), q.y - p.y) }; }
        ctx.save(); ctx.setTransform(M0); o.hold.draw(ctx, WP, u, lw); ctx.restore(); return;
      }
      const hp = handPos[o.hold.hand || 'R'];
      if (!hp) return;
      ctx.save(); ctx.translate(hp.x, hp.y); ctx.rotate((hp.fa ?? hp.a) * (o.hold.follow ?? 0.5));
      o.hold.draw(ctx, armW, u, lw);
      ctx.restore();
    };
    // 3. arms (behind the torso unless the pose crosses the body). Two passes: every hand is placed first, so a
    // two-handed hold (o.hold.under === 'both') can be drawn between the torso and BOTH arms (the hands grip it).
    const handPos = {};
    const arms = () => {
      const job = [];
      for (const side of [-1, 1]) {
        const a = side < 0 ? P.aL : -P.aR;
        const e = side < 0 ? (P.eL || 0) : -(P.eR || 0);
        const wr = side < 0 ? (P.wL || 0) : -(P.wR || 0);
        const sl = L.sleeves;
        const skin = L.handCol || L.skin;
        // foreshortening (sL / sR < 1): the arm points toward the camera and draws shorter; the hand keeps its size
        const fs = clamp(side < 0 ? (P.sL ?? 1) : (P.sR ?? 1), 0.35, 1.1);
        const sh = shoulder(g, side);
        const q = side < 0 ? (P.qL || 0) : (P.qR || 0), d = depth(q);
        const ax = sh.x, ay = sh.y, h = Math.max(g.handH * 1.15, g.armL * fs * d.len), aw = armW * d.wide;
        // skin block: the hand (0.77 x arm width) for long sleeves; forearm + hand for short sleeves
        const skinH = sl === 'short' ? g.handH * 1.32 : g.handH;
        const ao = {
          top: ARM.top, r: aw * ARM.r, hand: true,
          end: sl === 'none' ? null : skin, handH: g.handH, skinH,
          watch: L.watch && side > 0 && sl !== 'none' ? L.watch : null,
        };
        const col = sl === 'none' ? skin : L.sleeve;
        const hand = armHand(ax, ay, h, a, e, wr, aw, g.handH);
        // canvas-space hold point and hand angle (wa: the canvas rotation of the hand block, 0 = pointing down)
        { const m = ctx.getTransform(), ha = hand.ha ?? a, vx = -Math.sin(ha), vy = Math.cos(ha);
          hand.wx = m.a * hand.x + m.c * hand.y + m.e; hand.wy = m.b * hand.x + m.d * hand.y + m.f;
          hand.wa = Math.atan2(-(m.a * vx + m.c * vy), m.b * vx + m.d * vy); }
        const key = side < 0 ? 'L' : 'R';
        handPos[key] = hand;
        job.push({ side, key, a, e, wr, col, ax, ay, aw, h, ao, d, skin, sl });
      }
      if (o.hold && o.hold.under === 'both') drawHold();
      for (const j of job) {
        // o.hold.under (one hand): the prop goes between the body and this arm, so the hand block grips it
        if (o.hold && o.hold.under && o.hold.under !== 'both' && (o.hold.hand || 'R') === j.key) drawHold();
        if (j.e) jointLimb(ctx, j.ax, j.ay, j.aw, j.h, j.a, j.e, j.col, lw, j.ao, true, j.wr);
        else limb(ctx, j.ax, j.ay, j.aw, j.h, j.a, j.col, lw, Object.assign(j.ao, { wr: j.wr }));
        if (j.d.cap > 0.02 && !j.e) endFace(ctx, j.ax, j.ay, j.a, j.aw, j.h, j.d.cap, j.sl === 'none' ? j.col : j.skin, lw);
        // v10.2 palm toward the camera (P.palmL / palmR 0..1): the hand is nearer the lens, so it draws larger and
        // shows its palm face (the reference's forward gesture); the arm itself is foreshortened by the pose (s, q)
        const pk = j.side < 0 ? (P.palmL || 0) : (P.palmR || 0);
        if (pk > 0.01) {
          const hp = handPos[j.key], s2 = g.handH * (1.05 + 0.95 * pk), sk = j.skin;
          ctx.save(); ctx.translate(hp.x, hp.y); ctx.rotate(j.a * 0.35);
          bblock(ctx, -s2 * 0.5, -s2 * 0.55, s2, s2 * 1.02, s2 * 0.26, sk, lw * (1 + 0.3 * pk));
          ctx.globalAlpha = 0.55; line(ctx, [-s2 * 0.24, -s2 * 0.05, s2 * 0.2, -s2 * 0.12], lw * 0.8, inkOf(sk)); line(ctx, [-s2 * 0.2, s2 * 0.16, s2 * 0.22, s2 * 0.1], lw * 0.8, inkOf(sk));
          ctx.restore();
        }
      }
    };
    const heldUnder = o.hold && o.hold.under;
    // a two-handed hold (a basket carried in front) always has the arms in front of the torso
    const armsFront = P.front || (o.hold && o.hold.under === 'both');
    if (!armsFront) { arms(); if (!heldUnder && (!o.hold || !o.hold.front)) drawHold(); }

    // 4. torso
    drawTorso(ctx, L, u, tW, tH, tY, lw);
    if (armsFront && !P.overHead) { arms(); if (!heldUnder) drawHold(); }
    else if (!armsFront && o.hold && o.hold.front && !heldUnder) drawHold();

    // 5. Leo's neck headphones
    if (L.phones) {
      ctx.save();
      ctx.lineWidth = lw * 2.6; ctx.strokeStyle = inkOf(L.phones); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, tY + u * 0.02, u * 0.33, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
      ctx.lineWidth = lw * 1.4; ctx.strokeStyle = L.phones; ctx.stroke();
      ctx.restore();
      for (const sd of [-1, 1]) {
        bblock(ctx, sd * u * 0.33 - u * 0.065, tY + u * 0.05, u * 0.13, u * 0.17, u * 0.055, L.phones, lw * 0.9);
      }
    }

    // 6. head, face, hair, props (pivot at the neck for tilt / nod / turn)
    const neckY = tY + u * 0.04;
    ctx.save();
    if (o.headTilt) { ctx.translate(0, neckY); ctx.rotate(o.headTilt); ctx.translate(0, -neckY); }
    F.turn = clamp(o.headTurn || 0, -1, 1);
    F.nod = clamp(o.headNod || 0, -1, 1);
    drawHead(ctx, L, F, u, hY, u, hh, lw, t);
    ctx.restore();
    // hands on the face (cheeks, facepalm, crying, thinking): arms are drawn over the head, as in the reference
    if (P.front && P.overHead) { arms(); if (!heldUnder) drawHold(); }
    ctx.restore();   // upper body frame
    ctx.restore();
    return { hands: handPos, feet: _feetOut, drop, head: { x: o.x, y: o.y + hY + hh / 2, w: u } };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Roblox R6 limbs turn on ONE joint each and swing forward / back. Seen from the front that reads as:
  // shorter (cos), a little wider when it comes toward the camera, and the end face of the block showing.
  function depth(q) {
    const s = Math.sin(clamp(q, -1.5, 1.5));
    return { len: Math.max(0.56, Math.cos(q * 0.82)), wide: 1 + s * 0.13, cap: Math.max(0, s) };
  }
  // the underside of a block limb (hand or sole) that points at the viewer
  function endFace(ctx, px, py, ang, w, h, k, col, lw) {
    ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
    const ch = w * 0.42 * k;
    rr(ctx, -w / 2, h - w * 0.08, w, ch + w * 0.08, Math.min(w * ARM.r, ch * 0.6 + 1));
    ctx.fillStyle = shade(col, 0.16); ctx.fill();
    ctx.lineWidth = lw * 0.9; ctx.strokeStyle = inkOf(col); ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
  // mouth shapes for lip sync (the reference videos use 3-5 shapes swapped every 2-3 frames)
  const VISEME = { rest: 'smile', m: 'flat', a: 'laugh', e: 'grin', o: 'o', wide: 'laugh', small: 'small' };

  // where a hand is (the hold point, 90 % down the arm, turned with the hand around the wrist), in the
  // upper-body frame. Same maths as limb / jointLimb draw.
  function armHand(ax, ay, h, a, e, wr, w, handH) {
    let px = ax, py = ay, fa = a, len = h;
    if (e) {
      const j = (h - w * ARM.top) * 0.5;
      px = ax - Math.sin(a) * j; py = ay + Math.cos(a) * j; fa = a + e; len = h - j;
    }
    const wy = len - Math.min(len * 0.95, handH), d = len * 0.9 - wy;
    const lx = -Math.sin(wr) * d, ly = wy + Math.cos(wr) * d;
    const out = { x: px + lx * Math.cos(fa) - ly * Math.sin(fa), y: py + lx * Math.sin(fa) + ly * Math.cos(fa), a, ha: fa + wr };
    if (e) Object.assign(out, { fa, jx: px, jy: py, h2: len });
    return out;
  }

  // two-segment limb with a rounded joint (elbow / knee). Upper segment from the pivot with angle a,
  // lower segment bends by b at the joint. Arms: the sleeve continues on the forearm, which ends in the
  // same flush skin block as a straight arm (wrist turn wr rotates the hand block).
  // Returns the hand position (x, y), its angle fa and the joint (jx, jy) in the caller's frame.
  function jointLimb(ctx, px, py, w, h, a, b, col, lw, o, isArm, wr = 0) {
    const top = o.top ?? 0;
    const h1 = (h + w * top) * 0.5, h2 = h - h1 + w * top;
    const jx = px - Math.sin(a) * (h1 - w * top), jy = py + Math.cos(a) * (h1 - w * top);
    const fa = a + b;
    // lower segment first for legs (knee bends back: shin behind thigh), upper first for arms
    const lower = () => {
      if (isArm) {
        limb(ctx, jx, jy, w, h2, fa, col, lw, Object.assign({}, o, { top: 0, wr, noHL: true }));
        return;
      }
      const lo = Object.assign({}, o, { top: 0, r: o.r, topShade: false });
      lo.endK = Math.min(0.95, (o.endK ?? 0) * h / h2);
      if (o.band) lo.band = [1 - (1 - o.band[0]) * h / h2, 1 - (1 - o.band[1]) * h / h2, o.band[2], o.band[3]];
      limb(ctx, jx, jy, w, h2, fa, col, lw, lo);
    };
    const upper = () => {
      const uo = Object.assign({}, o, { end: null, band: null, sole: null, accent: null, hand: false, gloss: isArm ? 'arm' : 'leg' });
      limb(ctx, px, py, w, h1, a, col, lw, uo);
    };
    if (isArm) { upper(); lower(); } else { lower(); upper(); }
    // joint cap: a rounded patch of the segment colour so the bend reads as one soft limb
    ctx.save();
    ctx.beginPath(); ctx.arc(jx, jy, w * 0.5 - lw * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = col; ctx.fill();
    ctx.beginPath(); ctx.arc(jx, jy, w * 0.5, a + Math.PI * (b > 0 ? 0.05 : 1.05), a + Math.PI * (b > 0 ? 0.05 : 1.05) + Math.min(Math.PI * 0.9, Math.abs(b) + 0.4));
    ctx.lineWidth = lw; ctx.strokeStyle = inkOf(col); ctx.lineCap = 'round'; ctx.stroke();
    ctx.restore();
    // the elbow cap must never sit on the hand: redraw the skin block on top
    if (isArm && o.end) limb(ctx, jx, jy, w, h2, fa, col, lw, Object.assign({}, o, { top: 0, wr, skinOnly: true }));
    let hx, hy;
    if (isArm) {
      const wy = h2 - Math.min(h2 * 0.95, o.handH ?? w * ARM.hand), d = h2 * 0.9 - wy;
      const lx = -Math.sin(wr) * d, ly = wy + Math.cos(wr) * d;
      hx = jx + lx * Math.cos(fa) - ly * Math.sin(fa); hy = jy + lx * Math.sin(fa) + ly * Math.cos(fa);
    } else { hx = jx - Math.sin(fa) * h2; hy = jy + Math.cos(fa) * h2; }
    return { x: hx, y: hy, a, fa, ha: fa + (wr || 0), jx, jy, h2 };
  }

  function drawTorso(ctx, L, u, tW, tH, tY, lw) {
    const x = -tW / 2, top = L.top;
    // every panel, seam and pocket on the shirt is outlined in the shirt's own dark tint
    const ink = inkOf(L.shirt), INK = ink, INK_SOFT = ink;
    body(ctx, x, tY, tW, tH, u * 0.07, L.shirt, lw * 1.05, {
      gloss: 'torso', hlA: 0.35,
      after: () => {
        if (top === 'hoodie') {
          // hood collar: a rounded band hugging the neck
          ctx.beginPath();
          ctx.moveTo(x + tW * 0.04, tY - 2);
          ctx.quadraticCurveTo(0, tY + tH * 0.42, x + tW * 0.96, tY - 2);
          ctx.lineTo(x + tW * 0.78, tY - 2);
          ctx.quadraticCurveTo(0, tY + tH * 0.22, x + tW * 0.22, tY - 2);
          ctx.closePath();
          ctx.fillStyle = light(L.shirt, 0.1); ctx.fill();
          ctx.lineWidth = lw * 0.8; ctx.strokeStyle = INK; ctx.stroke();
          // drawstrings
          for (const sd of [-1, 1]) {
            const sx = sd * tW * 0.1;
            ctx.beginPath();
            ctx.moveTo(sx, tY + tH * 0.17);
            ctx.quadraticCurveTo(sx + sd * tW * 0.02, tY + tH * 0.28, sx, tY + tH * 0.38);
            ctx.lineWidth = lw * 1.6; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke();
            ctx.lineWidth = lw * 0.85; ctx.strokeStyle = L.strings; ctx.stroke();
            ell(ctx, sx, tY + tH * 0.4, lw * 0.95, lw * 0.95, L.strings, lw * 0.6, 0, ink);
          }
          // kangaroo pocket (wider at the top, like the competitor's)
          ctx.beginPath();
          ctx.moveTo(-tW * 0.26, tY + tH * 0.62);
          ctx.lineTo(tW * 0.26, tY + tH * 0.62);
          ctx.lineTo(tW * 0.22, tY + tH * 0.86);
          ctx.lineTo(-tW * 0.22, tY + tH * 0.86);
          ctx.closePath();
          ctx.fillStyle = shade(L.shirt, 0.1); ctx.fill();
          ctx.lineWidth = lw * 0.75; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
          // hem
          line(ctx, [x, tY + tH * 0.92, x + tW, tY + tH * 0.92], lw * 0.7, INK_SOFT);
        } else if (top === 'polo') {
          for (const sd of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(0, tY + tH * 0.1); ctx.lineTo(sd * tW * 0.33, tY + tH * 0.02); ctx.lineTo(sd * tW * 0.25, tY + tH * 0.25);
            ctx.closePath(); ctx.fillStyle = 'rgba(35,22,34,0.16)'; ctx.fill();
            ctx.beginPath();
            ctx.moveTo(0, tY + tH * 0.07); ctx.lineTo(sd * tW * 0.32, tY - 1); ctx.lineTo(sd * tW * 0.24, tY + tH * 0.22);
            ctx.closePath(); ctx.fillStyle = L.collar; ctx.fill();
            ctx.lineWidth = lw * 0.85; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
          }
          rr(ctx, -tW * 0.055, tY + tH * 0.07, tW * 0.11, tH * 0.3, u * 0.02);
          ctx.fillStyle = shade(L.shirt, 0.06); ctx.fill();
          ctx.lineWidth = lw * 0.65; ctx.strokeStyle = INK_SOFT; ctx.stroke();
          for (const yy of [0.18, 0.3]) ell(ctx, 0, tY + tH * yy, u * 0.021, u * 0.021, C.white, lw * 0.5, 0, ink);
          rr(ctx, tW * 0.17, tY + tH * 0.32, tW * 0.18, tH * 0.16, u * 0.022);
          ctx.fillStyle = shade(L.shirt, 0.05); ctx.fill();
          ctx.lineWidth = lw * 0.65; ctx.strokeStyle = INK_SOFT; ctx.stroke();
          if (L.belt) {
            const by = tY + tH * 0.87, bh = tH * 0.13;
            ctx.fillStyle = L.belt; ctx.fillRect(x - 2, by, tW + 4, bh + 2);
            line(ctx, [x, by, x + tW, by], lw * 0.85, inkOf(L.belt));
            bblock(ctx, -tW * 0.1, by - bh * 0.05, tW * 0.2, bh * 1.05, u * 0.025, L.buckle || C.sun, lw * 0.75);
            rr(ctx, -tW * 0.05, by + bh * 0.2, tW * 0.1, bh * 0.6, u * 0.012);
            ctx.fillStyle = L.belt; ctx.fill();
          }
        } else if (top === 'cardigan') {
          ctx.fillStyle = L.inner; ctx.fillRect(-tW * 0.18, tY - 2, tW * 0.36, tH + 4);
          ctx.fillStyle = 'rgba(35,22,34,0.08)';
          ctx.fillRect(-tW * 0.18, tY, tW * 0.05, tH);
          line(ctx, [-tW * 0.18, tY, -tW * 0.18, tY + tH], lw * 0.85, ink);
          line(ctx, [ tW * 0.18, tY,  tW * 0.18, tY + tH], lw * 0.85, ink);
          for (const yy of [0.42, 0.62, 0.82]) {
            ell(ctx, -tW * 0.25, tY + tH * yy, u * 0.03, u * 0.03, light(L.shirt, 0.3), lw * 0.6, 0, ink);
          }
          if (L.knit) {
            ctx.save(); ctx.strokeStyle = shade(L.shirt, 0.12); ctx.lineWidth = lw * 0.5;
            for (let yy = tY + tH * 0.16; yy < tY + tH * 0.84; yy += tH * 0.13) {
              ctx.beginPath();
              for (let xx = x + tW * 0.03; xx < -tW * 0.32; xx += tW * 0.07) {
                ctx.moveTo(xx, yy); ctx.lineTo(xx + tW * 0.035, yy + tH * 0.04); ctx.lineTo(xx + tW * 0.07, yy);
              }
              for (let xx = tW * 0.2; xx < tW / 2 - tW * 0.04; xx += tW * 0.07) {
                ctx.moveTo(xx, yy); ctx.lineTo(xx + tW * 0.035, yy + tH * 0.04); ctx.lineTo(xx + tW * 0.07, yy);
              }
              ctx.stroke();
            }
            ctx.restore();
          }
          line(ctx, [x, tY + tH * 0.9, -tW * 0.18, tY + tH * 0.9], lw * 0.65, INK_SOFT);
          line(ctx, [tW * 0.18, tY + tH * 0.9, tW / 2, tY + tH * 0.9], lw * 0.65, INK_SOFT);
        } else if (top === 'vest') {
          ctx.fillStyle = L.inner;
          ctx.beginPath(); ctx.moveTo(-tW * 0.27, tY - 2); ctx.lineTo(tW * 0.27, tY - 2); ctx.lineTo(0, tY + tH * 0.44); ctx.closePath();
          ctx.fill(); ctx.lineWidth = lw * 0.85; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
          for (const yy of [0.56, 0.72]) ell(ctx, 0, tY + tH * yy, u * 0.026, u * 0.026, light(L.shirt, 0.35), lw * 0.55, 0, ink);
          line(ctx, [x, tY + tH * 0.88, x + tW, tY + tH * 0.88], lw * 0.65, INK_SOFT);
        } else if (top === 'onesie') {
          ctx.fillStyle = light(L.shirt, 0.18);
          rr(ctx, -tW * 0.28, tY + tH * 0.16, tW * 0.56, tH * 0.48, u * 0.08);
          ctx.fill(); ctx.lineWidth = lw * 0.7; ctx.strokeStyle = INK_SOFT; ctx.stroke();
          for (const yy of [0.74, 0.88]) ell(ctx, 0, tY + tH * yy, u * 0.025, u * 0.025, C.white, lw * 0.55, 0, ink);
        } else if (top === 'jacket') {
          ctx.fillStyle = L.inner;
          ctx.beginPath(); ctx.moveTo(-tW * 0.17, tY - 2); ctx.lineTo(tW * 0.17, tY - 2); ctx.lineTo(0, tY + tH * 0.25); ctx.closePath(); ctx.fill();
          line(ctx, [0, tY + tH * 0.23, 0, tY + tH], lw * 0.85, ink);
          ctx.save(); ctx.setLineDash([lw * 0.6, lw * 0.75]);
          line(ctx, [lw * 0.8, tY + tH * 0.26, lw * 0.8, tY + tH * 0.96], lw * 0.7, '#FFE16B');
          ctx.restore();
          for (const sd of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(sd * tW * 0.17, tY - 1); ctx.lineTo(sd * tW * 0.37, tY - 1); ctx.lineTo(sd * tW * 0.11, tY + tH * 0.3);
            ctx.closePath(); ctx.fillStyle = shade(L.shirt, 0.08); ctx.fill();
            ctx.lineWidth = lw * 0.8; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
          }
          line(ctx, [x, tY + tH * 0.9, x + tW, tY + tH * 0.9], lw * 0.65, INK_SOFT);
        }
        // soft shadow under the head
        const g = ctx.createLinearGradient(0, tY, 0, tY + u * 0.12);
        g.addColorStop(0, rgba(ink, 0.12));
        g.addColorStop(1, rgba(ink, 0));
        ctx.fillStyle = g;
        ctx.fillRect(x, tY, tW, u * 0.12);
      }
    });

    if (L.emblem) {
      const ex = L.top === 'jacket' ? -tW * 0.25 : 0;
      const ey = tY + tH * (L.top === 'onesie' ? 0.4 : L.emblem === 'pad' ? 0.44 : 0.4);
      emblem(ctx, L.emblem, ex, ey, u * L._ek, lw, L);
    }
    if (L.locket) {
      ctx.save(); ctx.strokeStyle = '#C98E10'; ctx.lineWidth = lw * 0.65;
      ctx.beginPath(); ctx.moveTo(-tW * 0.15, tY + 2); ctx.quadraticCurveTo(0, tY + tH * 0.36, tW * 0.15, tY + 2); ctx.stroke();
      ctx.restore();
      heart(ctx, 0, tY + tH * 0.3, u * 0.07, L.locket, lw * 0.7);
    }
    if (L.brooch) {
      const bx = tW * 0.32, byy = tY + tH * 0.3;
      if (L.apple) {
        ell(ctx, bx, byy, u * 0.07, u * 0.064, L.brooch, lw * 0.7);
        ell(ctx, bx - u * 0.025, byy - u * 0.018, u * 0.019, u * 0.027, 'rgba(255,255,255,0.45)', 0, -0.4);
        line(ctx, [bx, byy - u * 0.055, bx + u * 0.01, byy - u * 0.1], lw * 0.65);
        ell(ctx, bx + u * 0.04, byy - u * 0.09, u * 0.031, u * 0.015, C.kelly, lw * 0.45, -0.5);
      } else {
        for (let i = 0; i < 5; i++) {
          const a = i * Math.PI * 2 / 5;
          ell(ctx, bx + Math.cos(a) * u * 0.042, byy + Math.sin(a) * u * 0.042, u * 0.032, u * 0.032, L.brooch, lw * 0.5);
        }
        ell(ctx, bx, byy, u * 0.028, u * 0.028, C.sun, lw * 0.5);
      }
    }
    if (L.bowtie) {
      for (const sd of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, tY + tH * 0.12); ctx.lineTo(sd * u * 0.13, tY + tH * 0.04); ctx.lineTo(sd * u * 0.13, tY + tH * 0.22);
        ctx.closePath(); ctx.fillStyle = L.bowtie; ctx.fill();
        ctx.lineWidth = lw * 0.8; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      }
      ell(ctx, 0, tY + tH * 0.13, u * 0.035, u * 0.04, shade(L.bowtie, 0.12), lw * 0.65);
    }
  }

  // ---------- hair painting helpers ----------
  function hairTools(ctx, hY, hw, hh, lw, hc) {
    const paint = (p, col = hc, extra, lwk = 1.1) => {
      ctx.save();
      const g = ctx.createLinearGradient(0, hY - hh * 0.35, 0, hY + hh * 0.6);
      g.addColorStop(0, light(col, 0.05));
      g.addColorStop(0.5, col);
      g.addColorStop(1, deepen(col, 0.04));
      ctx.fillStyle = g;
      ctx.fill(p);
      ctx.save();
      ctx.clip(p);
      if (extra) extra();
      ctx.restore();
      ctx.lineWidth = lw * lwk;
      ctx.strokeStyle = inkOf(col);
      ctx.lineJoin = 'round';
      ctx.stroke(p);
      ctx.restore();
    };
    // lighter wavy texture strokes (the competitor's signature hair detail)
    const waves = (ys, x0, x1, col = light(hc, 0.38), amp = 0.018, per = 0.24, a = 0.7) => {
      ctx.save();
      ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = hw * 0.028; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const yy of ys) {
        ctx.beginPath();
        let first = true;
        for (let xx = x0; xx <= x1 + 1e-6; xx += 0.015) {
          const X = xx * hw, Y = hY + yy * hh + Math.sin((xx - x0) / per * Math.PI * 2) * amp * hw;
          if (first) { ctx.moveTo(X, Y); first = false; } else ctx.lineTo(X, Y);
        }
        ctx.stroke();
      }
      ctx.restore();
    };
    // curved light streak through three points (x in hw, y in hh)
    const streak = (pts, col = light(hc, 0.4), a = 0.6, wk = 0.03) => {
      ctx.save();
      ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = hw * wk; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0] * hw, hY + pts[0][1] * hh);
      ctx.quadraticCurveTo(pts[1][0] * hw, hY + pts[1][1] * hh, pts[2][0] * hw, hY + pts[2][1] * hh);
      ctx.stroke();
      ctx.restore();
    };
    // drippy bang edge from notch to notch (right to left): round U-shaped lobes that
    // hang to depth D[i], with sharp notches between them (competitor bangs)
    const drip = (p, N, D) => {
      for (let i = 0; i < N.length - 1; i++) {
        const [x0, y0] = N[i], [x1, y1] = N[i + 1];
        const cy = (8 * D[i] - y0 - y1) / 6, dx = (x1 - x0) * 0.06;
        p.bezierCurveTo((x0 + dx) * hw, hY + cy * hh, (x1 - dx) * hw, hY + cy * hh, x1 * hw, hY + y1 * hh);
      }
    };
    // helmet outline: outer half-width O, inner flap edge I, dome top T, flap bottoms fb
    const helmet = (p, O, I, T, fb, fbR = fb) => {
      p.moveTo(-I * hw, hY + fb * hh);
      p.quadraticCurveTo(-O * hw, hY + (fb + 0.07) * hh, -O * hw, hY + (fb - 0.13) * hh);
      p.lineTo(-O * hw, hY + 0.12 * hh);
      const c = (T - 0.03) / 0.75;
      p.bezierCurveTo(-O * 0.98 * hw, hY + c * hh, O * 0.98 * hw, hY + c * hh, O * hw, hY + 0.12 * hh);
      p.lineTo(O * hw, hY + (fbR - 0.13) * hh);
      p.quadraticCurveTo(O * hw, hY + (fbR + 0.07) * hh, I * hw, hY + fbR * hh);
    };
    return { paint, waves, streak, drip, helmet };
  }

  // ---------- hair behind the head ----------
  function hairBack(ctx, L, u, hY, hw, hh, lw) {
    const hc = L.hairCol;
    if (!hc) return;
    const { paint } = hairTools(ctx, hY, hw, hh, lw, hc);
    if (L.hair === 'pigtails') {
      for (const sd of [-1, 1]) {
        const p = new Path2D();
        p.ellipse(sd * hw * 0.68, hY + hh * 0.42, u * 0.16, u * 0.22, sd * 0.22, 0, Math.PI * 2);
        paint(p, hc, () => {
          ctx.globalAlpha = 0.5;
          ell(ctx, sd * hw * 0.66 - u * 0.04, hY + hh * 0.3, u * 0.03, u * 0.08, light(hc, 0.4), 0, sd * 0.22);
          ctx.globalAlpha = 1;
        });
      }
    }
    if (L.hair === 'bun') {
      const p = new Path2D();
      p.arc(0, hY - hh * 0.36, u * 0.2, 0, Math.PI * 2);
      paint(p, hc, () => {
        ctx.globalAlpha = 0.55;
        ell(ctx, -u * 0.06, hY - hh * 0.45, u * 0.08, u * 0.035, light(hc, 0.4), 0, -0.3);
        ctx.globalAlpha = 1;
      });
    }
    if (L.hair === 'spacebuns') {
      for (const sd of [-1, 1]) {
        const p = new Path2D();
        p.arc(sd * hw * 0.38, hY - hh * 0.2, u * 0.17, 0, Math.PI * 2);
        paint(p, hc, () => {
          ctx.globalAlpha = 0.6;
          ell(ctx, sd * hw * 0.38 - u * 0.05, hY - hh * 0.28, u * 0.06, u * 0.03, light(hc, 0.4), 0, -0.4);
          ctx.globalAlpha = 1;
        });
      }
    }
    if (L.hair === 'bob') {
      bblock(ctx, -hw * 0.6, hY + hh * 0.04, hw * 1.2, hh * 0.84, u * 0.16, deepen(hc, 0.03), lw * 1.1, { ink: inkOf(hc) });
    }
    if (L.hair === 'hood') {
      bblock(ctx, -hw * 0.6, hY - hh * 0.14, hw * 1.2, hh * 1.18, u * 0.3, hc, lw * 1.1);
    }
  }

  // ---------- head ----------
  function drawHead(ctx, L, F, u, hY, hw, hh, lw, t) {
    const x = -hw / 2;
    // v7: flat skin ramping a little darker to the chin (L6_427: L .75 top -> .63 chin), one soft cheek
    // streak on the left, outline in the skin's own dark tint. No side band.
    body(ctx, x, hY, hw, hh, u * HEAD_R, L.skin, lw * 1.12, {
      lk: 0.03, dk: 0.05, gloss: L.hollow ? null : 'head', hlA: 0.32,
      after: () => {
        // soft shade along the chin
        const g = ctx.createLinearGradient(0, hY + hh * 0.8, 0, hY + hh);
        g.addColorStop(0, rgba(L.skinSh || shade(L.skin, 0.2), 0));
        g.addColorStop(1, rgba(L.skinSh || shade(L.skin, 0.2), 0.32));
        ctx.fillStyle = g;
        ctx.fillRect(x, hY + hh * 0.82, hw, hh * 0.2);
        if (F.redface) {
          const r = ctx.createLinearGradient(0, hY, 0, hY + hh);
          r.addColorStop(0, 'rgba(255,45,55,0)');
          r.addColorStop(1, 'rgba(255,45,55,0.26)');
          ctx.fillStyle = r;
          ctx.fillRect(x, hY, hw, hh);
        }
        if (L.hair === 'bald') ell(ctx, -hw * 0.16, hY + hh * 0.14, hw * 0.15, hh * 0.05, 'rgba(255,255,255,0.4)', 0, -0.15);
        // 3/4 turn: the far cheek becomes a shaded side plane with a soft edge line
        const k = F.turn || 0;
        if (Math.abs(k) > 0.02) {
          const bw = Math.abs(k) * hw * 0.24, sx = k > 0 ? x : x + hw - bw;
          const sg = ctx.createLinearGradient(sx, 0, sx + bw, 0);
          const sc = L.skinSh || shade(L.skin, 0.2);
          sg.addColorStop(k > 0 ? 0 : 1, rgba(sc, 0.95));
          sg.addColorStop(k > 0 ? 1 : 0, rgba(sc, 0.55));
          ctx.fillStyle = sg; ctx.fillRect(sx, hY, bw, hh);
          const ex = k > 0 ? sx + bw : sx;
          ctx.save(); ctx.globalAlpha = 0.35 * Math.min(1, Math.abs(k) * 2);
          line(ctx, [ex, hY + hh * 0.08, ex, hY + hh * 0.92], lw * 0.7, inkOf(L.skin));
          ctx.restore();
        }
      }
    });

    // features slide toward the side the head turns to, and compress a little (3/4 view)
    const tk = F.turn || 0, nk = F.nod || 0;
    ctx.save();
    if (tk || nk) {
      ctx.translate(tk * hw * 0.11, nk * hh * 0.07);
      ctx.translate(0, hY + hh / 2); ctx.scale(1 - Math.abs(tk) * 0.14, 1 - Math.abs(nk) * 0.06); ctx.translate(0, -(hY + hh / 2));
    }
    if (!L.hollow) drawFace(ctx, L, F, u, hY, hw, hh, lw, t);
    else hollowFace(ctx, u, hY, hw, hh, lw, t);
    if (L.dadV3 && L.glasses) glasses(ctx,L,u,hY,hw,hh,lw);
    ctx.restore();

    ctx.save();
    if (tk) ctx.translate(tk * hw * 0.04, 0);
    hairFront(ctx, L, u, hY, hw, hh, lw);
    if (L.glasses && !L.dadV3) { if (tk) ctx.translate(tk * hw * 0.07, nk * hh * 0.07); glasses(ctx, L, u, hY, hw, hh, lw); }
    ctx.restore();

    if (L.pencil) {
      ctx.save(); ctx.translate(hw * 0.46, hY - hh * 0.02); ctx.rotate(-0.72);
      block(ctx, -u * 0.035, -u * 0.22, u * 0.07, u * 0.36, u * 0.012, C.sun, lw * 0.75, { noHL: true, side: 0.25 });
      ctx.fillStyle = '#FF8FB8'; ctx.fillRect(-u * 0.035 + lw * 0.4, -u * 0.22 + lw * 0.4, u * 0.07 - lw * 0.8, u * 0.06);
      ctx.fillStyle = '#D5D8E2'; ctx.fillRect(-u * 0.035 + lw * 0.4, -u * 0.16, u * 0.07 - lw * 0.8, u * 0.024);
      ctx.beginPath(); ctx.moveTo(-u * 0.035, u * 0.14); ctx.lineTo(u * 0.035, u * 0.14); ctx.lineTo(0, u * 0.22); ctx.closePath();
      ctx.fillStyle = '#F6D2A8'; ctx.fill(); ctx.lineWidth = lw * 0.75; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-u * 0.013, u * 0.19); ctx.lineTo(u * 0.013, u * 0.19); ctx.lineTo(0, u * 0.22); ctx.closePath();
      ctx.fillStyle = INK; ctx.fill();
      ctx.restore();
    }

    if (F.anger) anger(ctx, hw * 0.44, hY + hh * 0.06, u * 0.11, lw);
    if (F.sweat) {
      const p = ((t * 0.55) % 1 + 1) % 1;
      drop(ctx, hw * 0.39, hY + hh * (0.34 + 0.2 * p * p), u * 0.034, lw, Math.min(1, p * 8) * (p > 0.82 ? (1 - p) / 0.18 : 1));
    }
    if (F.zzz) {
      ctx.save(); ctx.fillStyle = C.white; ctx.strokeStyle = INK; ctx.lineWidth = lw * 1.1; ctx.textAlign = 'center';
      [['z', 0.5, 0.02, 0.15], ['Z', 0.66, -0.13, 0.2]].forEach(([s, dx, dy, sz]) => {
        ctx.font = `400 ${u * sz}px "Lilita One", sans-serif`;
        ctx.strokeText(s, hw * dx, hY + hh * dy);
        ctx.fillText(s, hw * dx, hY + hh * dy);
      });
      ctx.restore();
    }
  }

  // ---------- front hair (helmet construction) ----------
  function hairFront(ctx, L, u, hY, hw, hh, lw) {
    if (!L.hairCol || L.hair === 'none') return;
    const hc = L.hairCol;
    const { paint, waves, streak, drip, helmet } = hairTools(ctx, hY, hw, hh, lw, hc);

    if (L.hair === 'bowl') {
      // hero bowl: wider than the head, flaps to half the face, drippy bangs, wavy texture
      if (L.cowlick) {
        const tf = new Path2D(), ty = hY - hh * 0.22;
        tf.moveTo(-hw * 0.11, ty + hh * 0.06);
        tf.bezierCurveTo(-hw * 0.12, ty - hh * 0.22, hw * 0.15, ty - hh * 0.27, hw * 0.2, ty - hh * 0.15);
        tf.quadraticCurveTo(hw * 0.06, ty - hh * 0.13, hw * 0.1, ty + hh * 0.06);
        tf.closePath();
        paint(tf, hc);
      }
      // side flaps hang to ~0.66 of head height, past the eye line (v01/f_020, v10/f_102)
      const p = new Path2D();
      helmet(p, 0.63, 0.43, -0.31, 0.68, 0.64);
      p.lineTo(0.43 * hw, hY + 0.27 * hh);
      drip(p, [[0.43, 0.25], [0.29, 0.2], [0.15, 0.23], [0.02, 0.2], [-0.12, 0.23], [-0.27, 0.2], [-0.43, 0.25]],
              [0.34, 0.3, 0.33, 0.29, 0.33, 0.31]);
      p.lineTo(-0.43 * hw, hY + 0.68 * hh);
      p.closePath();
      paint(p, hc, () => {
        waves([-0.13, 0.0], -0.36, 0.3);
        // darker contour riding just above the bangs
        waves([0.12], -0.4, 0.38, shade(hc, 0.28), 0.014, 0.2, 0.45);
      });
    } else if (L.hair === 'pigtails') {
      const p = new Path2D();
      helmet(p, 0.58, 0.42, -0.27, 0.46);
      p.lineTo(0.42 * hw, hY + 0.3 * hh);
      p.quadraticCurveTo(0.22 * hw, hY + 0.37 * hh, 0, hY + 0.21 * hh);
      p.quadraticCurveTo(-0.22 * hw, hY + 0.37 * hh, -0.42 * hw, hY + 0.3 * hh);
      p.lineTo(-0.42 * hw, hY + 0.46 * hh);
      p.closePath();
      paint(p, hc, () => {
        line(ctx, [0, hY - hh * 0.24, 0, hY + hh * 0.2], lw * 0.8, shade(hc, 0.25));
        streak([[-0.42, 0.02], [-0.3, -0.16], [-0.12, -0.2]]);
        streak([[0.14, -0.2], [0.3, -0.16], [0.42, 0.02]], light(hc, 0.4), 0.4);
      });
      for (const sd of [-1, 1]) {
        for (const yy of [0.17, 0.32]) {
          ell(ctx, sd * hw * 0.57, hY + hh * yy, u * 0.062, u * 0.062, L.bobble, lw * 0.9, 0, inkOf(L.bobble));
          ell(ctx, sd * hw * 0.57 - u * 0.02, hY + hh * yy - u * 0.02, u * 0.02, u * 0.015, 'rgba(255,255,255,0.85)');
        }
      }
    } else if (L.hair === 'swirl') {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-hw * 0.03, hY + hh * 0.02);
      ctx.bezierCurveTo(-hw * 0.14, hY - hh * 0.34, hw * 0.24, hY - hh * 0.36, hw * 0.15, hY - hh * 0.13);
      ctx.bezierCurveTo(hw * 0.09, hY - hh * 0.02, 0, hY - hh * 0.12, hw * 0.06, hY - hh * 0.17);
      ctx.lineWidth = lw * 3.4; ctx.strokeStyle = inkOf(hc); ctx.lineCap = 'round'; ctx.stroke();
      ctx.lineWidth = lw * 1.7; ctx.strokeStyle = hc; ctx.stroke();
      ctx.restore();
    } else if (L.hair === 'bun') {
      const p = new Path2D();
      helmet(p, 0.56, 0.44, -0.25, 0.4);
      p.lineTo(0.44 * hw, hY + 0.3 * hh);
      p.quadraticCurveTo(0.16 * hw, hY + 0.33 * hh, -0.12 * hw, hY + 0.04 * hh);
      p.quadraticCurveTo(-0.3 * hw, hY + 0.26 * hh, -0.44 * hw, hY + 0.3 * hh);
      p.lineTo(-0.44 * hw, hY + 0.4 * hh);
      p.closePath();
      paint(p, hc, () => {
        streak([[-0.38, -0.02], [-0.26, -0.17], [-0.08, -0.2]]);
        streak([[0.06, -0.12], [0.24, -0.12], [0.38, 0.04]], light(hc, 0.4), 0.45);
      });
      // gold scrunchie where the bun meets the head
      bblock(ctx, -u * 0.17, hY - hh * 0.25, u * 0.34, u * 0.1, u * 0.05, L.scrunchie, lw * 0.9, {
        after: () => {
          for (let i = 1; i < 5; i++) {
            line(ctx, [-u * 0.17 + i * u * 0.068, hY - hh * 0.24, -u * 0.17 + i * u * 0.068, hY - hh * 0.25 + u * 0.09], lw * 0.5, shade(L.scrunchie, 0.22));
          }
        }
      });
      // curls puffing out at cheek level
      for (const sd of [-1, 1]) {
        paintCircleUnion(ctx, [
          [sd * hw * 0.55, hY + hh * 0.42, u * 0.085],
          [sd * hw * 0.56, hY + hh * 0.57, u * 0.09],
          [sd * hw * 0.53, hY + hh * 0.71, u * 0.075],
        ], hc, lw * 0.95, () => {
          ctx.globalAlpha = 0.5;
          for (const yy of [0.42, 0.57]) ell(ctx, sd * hw * 0.54 - u * 0.02, hY + hh * yy - u * 0.03, u * 0.03, u * 0.018, light(hc, 0.4));
          ctx.globalAlpha = 1;
        });
      }
    } else if (L.hair === 'flattop') {
      // dad: flat top flush with the head, sideburns to half the face, forelock notch
      // v10/f_110: low cap of hair (top only ~0.1 above the head), hairline ~0.24 with one
      // small forelock scallop, sideburn flaps to half the face with rounded bottoms
      const O = 0.53, I = 0.43, T = -0.12, fb = 0.5, rc = 0.05;
      const p = new Path2D();
      p.moveTo(-O * hw, hY + (fb - rc) * hh);
      p.lineTo(-O * hw, hY + 0.1 * hh);
      // soft dome: flat in the middle, round at the corners (v10/f_110)
      const tc = (T - 0.25 * 0.1) / 0.75;
      p.bezierCurveTo(-O * hw, hY + tc * hh, O * hw, hY + tc * hh, O * hw, hY + 0.1 * hh);
      p.lineTo(O * hw, hY + (fb - rc) * hh);
      p.quadraticCurveTo(O * hw, hY + fb * hh, (O - rc) * hw, hY + fb * hh);
      p.lineTo(I * hw, hY + fb * hh);
      p.lineTo(I * hw, hY + 0.29 * hh);
      p.quadraticCurveTo(I * hw, hY + 0.21 * hh, (I - 0.08) * hw, hY + 0.21 * hh);
      p.quadraticCurveTo(0.0, hY + 0.18 * hh, -0.16 * hw, hY + 0.21 * hh);
      p.quadraticCurveTo(-0.23 * hw, hY + 0.29 * hh, -0.3 * hw, hY + 0.22 * hh);
      p.quadraticCurveTo(-0.39 * hw, hY + 0.21 * hh, -I * hw, hY + 0.29 * hh);
      p.lineTo(-I * hw, hY + fb * hh);
      p.lineTo(-(O - rc) * hw, hY + fb * hh);
      p.quadraticCurveTo(-O * hw, hY + fb * hh, -O * hw, hY + (fb - rc) * hh);
      p.closePath();
      paint(p, hc, () => {
        streak([[-0.38, 0.02], [-0.24, -0.04], [-0.08, -0.03]], light(hc, 0.45), 0.5, 0.035);
        streak([[0.06, -0.03], [0.22, -0.06], [0.38, 0.0]], light(hc, 0.45), 0.5, 0.035);
        streak([[0.04, 0.08], [0.2, 0.05], [0.36, 0.1]], light(hc, 0.4), 0.35, 0.03);
        ctx.beginPath(); ctx.moveTo(-0.05 * hw, hY + T * hh + lw); ctx.quadraticCurveTo(-0.11 * hw, hY + 0.05 * hh, -0.22 * hw, hY + 0.17 * hh);
        ctx.lineWidth = lw * 0.7; ctx.strokeStyle = shade(hc, 0.2); ctx.lineCap = 'round'; ctx.stroke();
      });
    } else if (L.hair === 'quiff') {
      const O = 0.53, I = 0.45, fb = 0.4;
      const p = new Path2D();
      p.moveTo(-O * hw, hY + fb * hh);
      p.lineTo(-O * hw, hY + 0.08 * hh);
      p.bezierCurveTo(-O * hw, hY - 0.1 * hh, -0.3 * hw, hY - 0.13 * hh, -0.1 * hw, hY - 0.13 * hh);
      // the swept front: rises to a crest over his right eye and curls back
      p.bezierCurveTo(0.12 * hw, hY - 0.3 * hh, 0.5 * hw, hY - 0.34 * hh, 0.6 * hw, hY - 0.2 * hh);
      p.bezierCurveTo(0.66 * hw, hY - 0.1 * hh, 0.56 * hw, hY - 0.04 * hh, O * hw, hY + 0.06 * hh);
      p.lineTo(O * hw, hY + fb * hh);
      p.quadraticCurveTo(O * hw, hY + (fb + 0.04) * hh, (O - 0.04) * hw, hY + (fb + 0.04) * hh);
      p.lineTo(I * hw, hY + (fb + 0.04) * hh);
      p.lineTo(I * hw, hY + 0.2 * hh);
      // hairline: low on his right, a side part high on his left
      p.bezierCurveTo(0.3 * hw, hY + 0.13 * hh, 0.0, hY + 0.19 * hh, -0.2 * hw, hY + 0.13 * hh);
      p.quadraticCurveTo(-0.34 * hw, hY + 0.1 * hh, -I * hw, hY + 0.2 * hh);
      p.lineTo(-I * hw, hY + (fb + 0.04) * hh);
      p.lineTo(-(O - 0.04) * hw, hY + (fb + 0.04) * hh);
      p.quadraticCurveTo(-O * hw, hY + (fb + 0.04) * hh, -O * hw, hY + fb * hh);
      p.closePath();
      paint(p, hc, () => {
        streak([[-0.05, -0.08], [0.2, -0.22], [0.48, -0.24]], light(hc, 0.5), 0.55, 0.04);
        streak([[-0.4, 0.0], [-0.28, -0.06], [-0.12, -0.08]], light(hc, 0.4), 0.4, 0.03);
        ctx.beginPath(); ctx.moveTo(-0.2 * hw, hY + 0.12 * hh); ctx.quadraticCurveTo(-0.22 * hw, hY - 0.02 * hh, -0.12 * hw, hY - 0.11 * hh);
        ctx.lineWidth = lw * 0.75; ctx.strokeStyle = shade(hc, 0.22); ctx.lineCap = 'round'; ctx.stroke();
      });
    } else if (L.hair === 'curls') {
      // Nana: silver curl cloud, one clean outline
      paintCircleUnion(ctx, [
        [-hw * 0.36, hY - hh * 0.02, u * 0.17],
        [-hw * 0.13, hY - hh * 0.14, u * 0.18],
        [ hw * 0.13, hY - hh * 0.14, u * 0.18],
        [ hw * 0.36, hY - hh * 0.02, u * 0.17],
        [-hw * 0.52, hY + hh * 0.22, u * 0.12],
        [ hw * 0.52, hY + hh * 0.22, u * 0.12],
        [-hw * 0.54, hY + hh * 0.42, u * 0.11],
        [ hw * 0.54, hY + hh * 0.42, u * 0.11],
        [-hw * 0.24, hY + hh * 0.08, u * 0.085],
        [ 0,        hY + hh * 0.06, u * 0.085],
        [ hw * 0.24, hY + hh * 0.08, u * 0.085],
      ], hc, lw, () => {
        const g = ctx.createLinearGradient(-hw * 0.5, hY - hh * 0.3, hw * 0.6, hY + hh * 0.5);
        g.addColorStop(0, 'rgba(255,255,255,0.35)');
        g.addColorStop(0.5, 'rgba(255,255,255,0)');
        g.addColorStop(1, rgba(shade(hc, 0.2), 0.6));
        ctx.fillStyle = g;
        ctx.fillRect(-hw, hY - hh, hw * 2, hh * 2);
        ctx.strokeStyle = '#B4ACCC'; ctx.lineWidth = lw * 0.7; ctx.lineCap = 'round';
        for (const [dx, dy] of [[-0.3, -0.06], [-0.06, -0.17], [0.2, -0.14], [0.4, -0.02], [-0.46, 0.3], [0.48, 0.32]]) {
          ctx.beginPath(); ctx.arc(dx * hw, hY + dy * hh, u * 0.05, 0.6, 4.1); ctx.stroke();
        }
      });
    } else if (L.hair === 'bald') {
      for (const sd of [-1, 1]) {
        paintCircleUnion(ctx, [
          [sd * hw * 0.5, hY + hh * 0.3, u * 0.085],
          [sd * hw * 0.53, hY + hh * 0.45, u * 0.09],
          [sd * hw * 0.5, hY + hh * 0.6, u * 0.075],
        ], hc, lw * 0.95, () => {
          ctx.strokeStyle = '#CFC8BE'; ctx.lineWidth = lw * 0.6;
          ctx.beginPath(); ctx.arc(sd * hw * 0.52, hY + hh * 0.45, u * 0.04, 0.6, 4.1); ctx.stroke();
        });
      }
      if (L.cap) {
        const p = new Path2D();
        p.moveTo(-hw * 0.56, hY + hh * 0.27);
        p.bezierCurveTo(-hw * 0.55, hY - hh * 0.3, hw * 0.55, hY - hh * 0.3, hw * 0.56, hY + hh * 0.27);
        p.closePath();
        paint(p, L.cap, () => {
          ctx.strokeStyle = shade(L.cap, 0.16); ctx.lineWidth = lw * 0.5;
          for (let i = -8; i < 10; i += 2) {
            ctx.beginPath(); ctx.moveTo(i * hw * 0.07, hY - hh * 0.3); ctx.lineTo(i * hw * 0.07 + hw * 0.12, hY + hh * 0.3); ctx.stroke();
          }
          streak([[-0.38, 0.04], [-0.24, -0.12], [-0.04, -0.14]], light(L.cap, 0.45), 0.55);
        });
        bblock(ctx, -hw * 0.6, hY + hh * 0.2, hw * 0.86, hh * 0.12, u * 0.055, deepen(L.cap, 0.04), lw, { ink: inkOf(L.cap) });
      }
    } else if (L.hair === 'cap') {
      // Leo: backwards snapback with short dark hair at the temples
      for (const sd of [-1, 1]) {
        bblock(ctx, sd > 0 ? hw * 0.4 : -hw * 0.52, hY + hh * 0.2, hw * 0.12, hh * 0.3, u * 0.03, L.hairCol, lw * 0.8);
      }
      const p = new Path2D();
      p.moveTo(-hw * 0.57, hY + hh * 0.32);
      p.bezierCurveTo(-hw * 0.56, hY - hh * 0.38, hw * 0.56, hY - hh * 0.38, hw * 0.57, hY + hh * 0.32);
      p.closePath();
      paint(p, L.capCol, () => {
        line(ctx, [0, hY - hh * 0.2, 0, hY + hh * 0.15], lw * 0.6, shade(L.capCol, 0.22));
        streak([[-0.4, 0.06], [-0.28, -0.14], [-0.06, -0.18]], light(L.capCol, 0.5), 0.55, 0.04);
      });
      bblock(ctx, -hw * 0.21, hY + hh * 0.17, hw * 0.42, hh * 0.13, u * 0.04, C.sun, lw * 0.85);
      ctx.save();
      ctx.fillStyle = INK; ctx.font = `400 ${u * 0.095}px "Lilita One", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('LVL', 0, hY + hh * 0.24);
      ctx.restore();
      ell(ctx, 0, hY - hh * 0.25, u * 0.05, u * 0.032, light(L.capCol, 0.2), lw * 0.75, 0, inkOf(L.capCol));
    } else if (L.hair === 'bob') {
      const p = new Path2D();
      helmet(p, 0.6, 0.44, -0.24, 0.84);
      p.lineTo(0.44 * hw, hY + 0.3 * hh);
      p.quadraticCurveTo(0.2 * hw, hY + 0.34 * hh, 0, hY + 0.29 * hh);
      p.quadraticCurveTo(-0.2 * hw, hY + 0.34 * hh, -0.44 * hw, hY + 0.3 * hh);
      p.lineTo(-0.44 * hw, hY + 0.84 * hh);
      p.closePath();
      paint(p, hc, () => {
        streak([[-0.4, 0.0], [-0.26, -0.15], [-0.06, -0.17]], '#7A5A7E', 0.7, 0.04);
        streak([[0.1, -0.14], [0.28, -0.12], [0.42, 0.04]], '#7A5A7E', 0.45, 0.035);
      });
    } else if (L.hair === 'spacebuns') {
      const p = new Path2D();
      helmet(p, 0.56, 0.43, -0.23, 0.44);
      p.lineTo(0.43 * hw, hY + 0.28 * hh);
      drip(p, [[0.43, 0.28], [0.2, 0.22], [0.0, 0.25], [-0.2, 0.22], [-0.43, 0.28]], [0.33, 0.31, 0.31, 0.33]);
      p.lineTo(-0.43 * hw, hY + 0.44 * hh);
      p.closePath();
      paint(p, hc, () => waves([-0.1, 0.03], -0.34, 0.3, light(hc, 0.5), 0.02, 0.15, 0.75));
    } else if (L.hair === 'hood') {
      const p = new Path2D();
      rrPath(p, -hw * 0.6, hY - hh * 0.14, hw * 1.2, hh * 1.18, u * 0.3);
      rrPath(p, -hw * 0.43, hY + hh * 0.1, hw * 0.86, hh * 0.84, u * 0.22);
      ctx.save();
      ctx.fillStyle = hc; ctx.fill(p, 'evenodd');
      ctx.lineWidth = lw * 1.1; ctx.strokeStyle = inkOf(hc); ctx.stroke(p);
      ctx.restore();
    }
  }

  function glasses(ctx, L, u, hY, hw, hh, lw) {
    const ey = hY + hh * 0.55, ex = u * 0.19;
    if (L.dadV3) {
      ctx.save();
      const cy=hY+hh*L.eyeY+u*.038*clamp(L.slipSpecs||0,0,1);
      ctx.lineWidth=lw*1.57; ctx.strokeStyle=L.glasses; ctx.lineJoin='round';
      for(const side of [-1,1]){
        ctx.beginPath();rr(ctx,side*ex-.16*u,cy-.148*u,.32*u,.296*u,.055*u);ctx.stroke();
      }
      line(ctx,[-.03*u,cy-.028*u,.03*u,cy-.028*u],lw*1.5,L.glasses);
      ctx.restore();return;
    }
    const big = L.glassesBig, sq = L.glassesSq;
    const rx = sq ? u * 0.15 : big ? u * 0.15 : u * 0.125, ry = sq ? u * 0.1 : big ? u * 0.12 : u * 0.125;
    const lens = sd => {
      ctx.beginPath();
      if (sq) rr(ctx, sd * ex - rx, ey - ry, rx * 2, ry * 2, ry * 0.28);
      else if (big) rr(ctx, sd * ex - rx, ey - ry, rx * 2, ry * 2, ry * 0.5);
      else ctx.ellipse(sd * ex, ey, rx, ry, 0, 0, Math.PI * 2);
    };
    ctx.save();
    for (const sd of [-1, 1]) {
      lens(sd);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
      ctx.lineWidth = lw * 2.4; ctx.strokeStyle = INK; ctx.stroke();
      ctx.lineWidth = lw * 1.25; ctx.strokeStyle = L.glasses; ctx.stroke();
    }
    line(ctx, [-ex + rx, ey - ry * 0.25, ex - rx, ey - ry * 0.25], lw * 2.2, INK);
    line(ctx, [-ex + rx, ey - ry * 0.25, ex - rx, ey - ry * 0.25], lw * 1.1, L.glasses);
    ctx.globalAlpha = 0.7;
    for (const sd of [-1, 1]) {
      line(ctx, [sd * ex - rx * 0.5, ey - ry * 0.3, sd * ex - rx * 0.15, ey - ry * 0.65], lw * 0.85, C.white);
    }
    ctx.restore();
  }

  // ---------- face ----------
  function drawFace(ctx, L, F, u, hY, hw, hh, lw, t) {
    const googly = L.eyes === 'googly', ek = L.eyeK || 1;
    const ex = u * 0.19;
    const ey = hY + hh * (L.eyeY || (googly ? 0.565 : 0.55));
    const R = u * 0.135 * ek;                         // kid eye radius
    const ax = u * 0.064 * ek, ay = u * 0.104 * ek;   // adult eye radii
    const eyeBot = ey + (googly ? R : ay);
    const cheekY = hY + hh * 0.72;
    const kind = F.eyes;

    // blush
    if (!L.noBlush) {
      for (const sd of [-1, 1]) {
        const bx = sd * u * (L.blushX || 0.31);
        const g = ctx.createRadialGradient(bx, cheekY, 0, bx, cheekY, u * 0.09);
        g.addColorStop(0, 'rgba(255,112,138,0.5)');
        g.addColorStop(0.6, 'rgba(255,112,138,0.25)');
        g.addColorStop(1, 'rgba(255,112,138,0)');
        ctx.save(); ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(bx, cheekY, u * 0.09, u * 0.055, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    if (L.freckles) {
      const fa = L.freckleAlpha ?? 0.45;
      for (const sd of [-1, 1]) {
        for (const [dx, dy] of [[-0.03, -0.012], [0.026, -0.018], [0, 0.02]]) {
          ell(ctx, sd * u * 0.31 + dx * u, cheekY + dy * u, u * 0.011, u * 0.011, `rgba(145,76,48,${fa})`);
        }
      }
    }

    const lashOpen = (x, y, sd, rx, ry) => {
      if (!L.lashes) return;
      ctx.save(); ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineWidth = u * 0.022;
      const angs = googly ? [0.38, 0.72, 1.06] : [0.45, 0.85];
      for (const a of angs) {
        const bx = x + sd * Math.cos(a) * rx, by = y - Math.sin(a) * ry;
        const dx = sd * Math.cos(a - 0.25), dy = -Math.sin(a + 0.15);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + dx * u * 0.03, by + dy * u * 0.03, bx + (dx * 1.2 + sd * 0.25) * u * 0.05, by + dy * u * 0.04);
        ctx.stroke();
      }
      ctx.restore();
    };

    const LK = F.look || [0, 0], BL = F.blink || 0;
    for (const sd of [-1, 1]) {
      const x = sd * ex;
      if (L.eyes === 'glow') { ell(ctx, x, ey, u * 0.06, u * 0.04 * (1 - BL * 0.9), '#E9FBFF'); continue; }
      const blinkShut = BL >= 0.82 && (kind === 'open' || kind === 'wide' || kind === 'half');
      if (blinkShut) {
        const r = u * (googly ? 0.1 : 0.075);
        ctx.save(); ctx.beginPath(); ctx.moveTo(x - r, ey + u * 0.01); ctx.quadraticCurveTo(x, ey + r * 0.55, x + r, ey + u * 0.01);
        ctx.lineWidth = u * 0.04; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke(); ctx.restore();
        continue;
      }

      if (kind === 'closed' || kind === 'happy' || (kind === 'wink' && sd > 0)) {
        const r = u * (googly ? 0.095 : 0.085);
        ctx.save();
        ctx.beginPath();
        if (kind === 'closed') ctx.arc(x, ey - r * 0.45, r, Math.PI * 0.2, Math.PI * 0.8);
        else ctx.arc(x, ey + r * 0.55, r, Math.PI * 1.18, Math.PI * 1.82);
        ctx.lineWidth = u * 0.042; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke();
        ctx.restore();
        if (L.lashes) {
          ctx.save(); ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineWidth = u * 0.02;
          const ox = x + sd * r * 0.86, oy = kind === 'closed' ? ey - r * 0.1 : ey - r * 0.02;
          for (const k of [0, 1]) {
            ctx.beginPath();
            ctx.moveTo(ox, oy - k * u * 0.025);
            ctx.lineTo(ox + sd * u * 0.045, oy - k * u * 0.025 - u * (0.02 + k * 0.02));
            ctx.stroke();
          }
          ctx.restore();
        }
        continue;
      }
      if (kind === 'heart') { heart(ctx, x, ey, googly ? R * 1.05 : u * 0.11, C.berry, lw); continue; }
      if (kind === 'star')  {
        const sr = googly ? R * 1.15 : u * 0.12;
        star(ctx, x, ey, sr, C.sun, lw);
        ell(ctx, x - sr * 0.22, ey - sr * 0.28, sr * 0.14, sr * 0.1, C.white);
        continue;
      }
      if (kind === 'dizzy') {
        const sr = googly ? R : u * 0.11;
        ctx.beginPath();
        for (let a = 0; a < 12; a += 0.3) ctx.lineTo(x + Math.cos(a + t * 6) * a * sr * 0.08, ey + Math.sin(a + t * 6) * a * sr * 0.08);
        ctx.lineWidth = u * 0.026; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke();
        continue;
      }

      const wide = kind === 'wide';
      if (googly || wide) {
        // big white eye, thick dark ring, dark pupil, two catchlights
        const r0 = googly ? R * (wide ? 1.08 : 1) : u * 0.12;
        const ry0 = r0 * 1.04;
        const pr = wide ? r0 * 0.3 : r0 * 0.47;
        const ppx = x - sd * r0 * (wide ? 0 : 0.05) * (1 - Math.abs(LK[0])) + LK[0] * r0 * 0.36, ppy = ey + r0 * (wide ? 0 : 0.06) + LK[1] * r0 * 0.3;
        ctx.save();
        ctx.beginPath(); ctx.ellipse(x, ey, r0, ry0, 0, 0, Math.PI * 2);
        ctx.fillStyle = C.white; ctx.fill();
        ctx.clip();
        ell(ctx, x, ey - ry0 * 0.9, r0 * 1.2, ry0 * 0.35, 'rgba(120,130,170,0.16)');
        const wet = !!F.tears, pk = wet ? 1.16 : 1;          // wet eyes: wider pupils, more catchlights
        ell(ctx, ppx, ppy, pr * pk, pr * pk * 1.05, DARK);
        ell(ctx, ppx + pr * 0.38, ppy - pr * 0.4, pr * (wet ? 0.46 : 0.36), pr * (wet ? 0.46 : 0.36), C.white);
        ell(ctx, ppx - pr * 0.42, ppy + pr * 0.42, pr * (wet ? 0.24 : 0.15), pr * (wet ? 0.24 : 0.15), C.white);
        if (wet) {
          ell(ctx, ppx + pr * 0.55, ppy + pr * 0.3, pr * 0.11, pr * 0.11, C.white);
          waterLine(ctx, x, ey, r0, ry0, t, sd);
        }
        if (F.lid && kind !== 'half') lid(ctx, L, F, x, ey, r0, ry0, sd, u);
        if (kind === 'half') {
          ctx.fillStyle = L.skin;
          ctx.fillRect(x - r0 * 1.3, ey - ry0 * 1.3, r0 * 2.6, ry0 * 1.2);
        }
        if (BL > 0.02 && kind !== 'half') {
          ctx.fillStyle = L.skin;
          ctx.fillRect(x - r0 * 1.3, ey - ry0 * 1.3, r0 * 2.6, ry0 * (0.3 + 2 * BL));
          line(ctx, [x - r0 * 1.1, ey - ry0 + 2 * ry0 * BL, x + r0 * 1.1, ey - ry0 + 2 * ry0 * BL], u * 0.034);
        }
        ctx.restore();
        ell(ctx, x, ey, r0, ry0, null, u * 0.034);
        if (kind === 'half') line(ctx, [x - r0 * 1.06, ey - ry0 * 0.1, x + r0 * 1.06, ey - ry0 * 0.1], u * 0.04);
        else lashOpen(x, ey, sd, r0 + u * 0.012, ry0 + u * 0.012);
      } else {
        // adult: solid dark oval with a big upper catchlight; the catchlights slide with the look
        const lx = x + LK[0] * ax * 0.35, ly = ey + LK[1] * ay * (L.dadV3 ? .045 : .2);
        ctx.save();
        ctx.beginPath(); ctx.ellipse(lx, ly, ax, ay, 0, 0, Math.PI * 2);
        ctx.fillStyle = DARK; ctx.fill();
        ctx.clip();
        ell(ctx, lx - ax * 0.15 + LK[0] * ax * 0.25, ly - ay * 0.42 + LK[1] * ay * 0.15, ax * (L.dadV3 ? .49 : .46), ax * (L.dadV3 ? .49 : .46), C.white);
        ell(ctx, lx + ax * 0.32, ly + ay * 0.45, ax * (F.tears ? 0.27 : 0.17), ax * (F.tears ? 0.27 : 0.17), C.white);
        if (F.tears) waterLine(ctx, lx, ly, ax, ay, t, sd);
        if (F.lid && kind !== 'half') lid(ctx, L, F, x, ey, ax * 1.15, ay, sd, u);
        if (kind === 'half') {
          ctx.fillStyle = L.skin;
          ctx.fillRect(x - ax * 2, ey - ay * 2, ax * 4, ay * 1.9);
        }
        if (BL > 0.02 && kind !== 'half') {
          ctx.fillStyle = L.skin;
          ctx.fillRect(lx - ax * 2, ly - ay * 1.2, ax * 4, ay * (0.2 + 2 * BL));
        }
        ctx.restore();
        if (BL > 0.02 && kind !== 'half') line(ctx, [lx - ax * 1.2, ly - ay + 2 * ay * BL, lx + ax * 1.2, ly - ay + 2 * ay * BL], u * 0.036);
        if (kind === 'half') line(ctx, [x - ax * 1.45, ey - ay * 0.1, x + ax * 1.45, ey - ay * 0.1], u * 0.038);
        else lashOpen(x, ey, sd, ax + u * 0.006, ay + u * 0.006);
      }
    }

    if (F.tears) {
      const ew = googly ? R : ax, eh = googly ? R * 1.04 : ay;
      for (const sd of [-1, 1]) {
        // 'well' (sad): the eyes brim, one slow tear on one side. 'stream' (crying): both cheeks.
        if (F.tears !== 'stream' && sd < 0) continue;
        meniscus(ctx, sd * ex, ey, ew, eh, u);
        tearRun(ctx, sd * (ex + ew * 0.45), ey + eh * 0.78, hY + hh * 0.97, sd, u, lw,
          F.tears === 'stream' ? t * 0.85 + (sd > 0 ? 0 : 0.47) : t * 0.42, F.tears === 'stream');
      }
    }
    // brows: thick rounded strokes
    if (L.eyes !== 'glow') {
      const bw = (googly ? u * 0.17 : u * 0.2) * (L.browW || 1);
      const bt = (googly ? u * 0.046 : u * 0.054) * (L.brow || 1);
      let by = googly ? ey - R - u * 0.05 : ey - ay - u * (L.browGap ?? 0.075);
      if (!L.dadV3 && kind === 'wide') by -= u * 0.03;
      const bc = L.browCol || INK;
      for (const sd of [-1, 1]) {
        let a = 0, dy = 0;
        if (F.brows === 'up') dy = -u * 0.025;
        if (F.brows === 'raise') dy = -u * 0.045;
        // v7 fix: the two signs were swapped (angry showed inner ends up, worried/sad inner ends down).
        // Canvas rotate(+) is clockwise, so the left brow (sd -1) needs +a to drop its inner end.
        if (F.brows === 'down') { a = -sd * 0.42; dy = u * 0.025; }
        if (F.brows === 'worried') { a = sd * 0.36; dy = -u * 0.012; }
        if (F.brows === 'raise1') { dy = sd > 0 ? -u * 0.04 : u * 0.008; a = sd > 0 ? -0.14 : 0.1; }
        ctx.save();
        if(L.dadV3){a*=.72;dy=Math.max(-.014*u,Math.min(.005*u,dy));}
        ctx.translate(sd * ex, by + dy);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(-bw * 0.5, bt * 0.35);
        ctx.quadraticCurveTo(0, -bt * 0.8, bw * 0.5, bt * 0.35);
        ctx.lineCap = 'round';
        if (L.browOutline) { ctx.lineWidth = bt + lw * 1.4; ctx.strokeStyle = INK; ctx.stroke(); }
        ctx.lineWidth = bt; ctx.strokeStyle = bc; ctx.stroke();
        ctx.restore();
      }
    }

    // moustache (dad; white for Pops)
    let mouthTop = eyeBot + u * (googly ? 0.035 : 0.06);
    const goatee = L.beard === 'goatee';
    if (L.stache || goatee) {
      const sy = eyeBot + u * (L.dadV3 ? .105 : .058);
      const sw = u * (goatee ? 0.19 : L.dadV3 ? .18 : 0.23), sh = u * (goatee ? 0.042 : L.dadV3 ? .028 : 0.05);
      const sc = goatee ? L.hairCol : (L.stacheCol || mix(L.hairCol, '#6B4430', 0.35));
      ctx.save();
      // Path2D so the outline stroke is the moustache, not the last highlight ellipse
      const sp = new Path2D();
      sp.moveTo(-sw, sy + sh * 0.45);
      sp.bezierCurveTo(-sw * 1.02, sy - sh * 0.7, -sw * 0.5, sy - sh * 1.35, -sw * 0.12, sy - sh * 0.8);
      sp.quadraticCurveTo(0, sy - sh * 0.55, sw * 0.12, sy - sh * 0.8);
      sp.bezierCurveTo(sw * 0.5, sy - sh * 1.35, sw * 1.02, sy - sh * 0.7, sw, sy + sh * 0.45);
      sp.bezierCurveTo(sw * 0.85, sy + sh * 1.2, sw * 0.3, sy + sh * 1.25, 0, sy + sh * 0.7);
      sp.bezierCurveTo(-sw * 0.3, sy + sh * 1.25, -sw * 0.85, sy + sh * 1.2, -sw, sy + sh * 0.45);
      sp.closePath();
      ctx.fillStyle = sc; ctx.fill(sp);
      ctx.save(); ctx.clip(sp);
      ctx.globalAlpha = 0.4;
      ell(ctx, -sw * 0.5, sy - sh * 0.45, sw * 0.25, sh * 0.25, light(sc, 0.5), 0, -0.2);
      ell(ctx, sw * 0.45, sy - sh * 0.45, sw * 0.18, sh * 0.2, light(sc, 0.4), 0, 0.2);
      ctx.restore();
      ctx.lineWidth = lw * 1.0; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(sp);
      ctx.restore();
      mouthTop = sy + sh * 1.05 + u * (L.dadV3 ? .032 : .01);
      if (goatee) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-u * 0.08, hY + hh * 0.93);
        ctx.quadraticCurveTo(0, hY + hh * 1.1, u * 0.08, hY + hh * 0.93);
        ctx.closePath();
        ctx.fillStyle = L.hairCol; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
        ctx.restore();
      }
    }

    // mouth
    if (L.eyes === 'glow') return;
    const m = F.mouth, top = mouthTop;
    const kidM = googly || L.build === 'baby';
    const mk = L.mouthK || 1;
    const W = (a, b) => (kidM ? a : b) * u * mk;

    if (L.paci && ['smile', 'small', 'happy'].includes(m)) {
      ell(ctx, 0, top + u * 0.05, u * 0.1, u * 0.065, L.paci, lw);
      ell(ctx, 0, top + u * 0.05, u * 0.042, u * 0.042, '#FFE1EA', lw * 0.65);
      ell(ctx, -u * 0.018, top + u * 0.035, u * 0.016, u * 0.012, 'rgba(255,255,255,0.85)');
      return;
    }

    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = u * 0.03;

    const D = (w, h, corners) => {
      h *= L.mouthH || 1;
      if (L.stache) h = Math.min(h, L.dadV3 ? hY+hh-top-.042*u : u * 0.2);
      const tl = top - h * 0.06;
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(-w / 2, tl);
        ctx.quadraticCurveTo(0, top + h * 0.1, w / 2, tl);
        ctx.bezierCurveTo(w / 2, top + h * 0.78, w * 0.27, top + h, 0, top + h);
        ctx.bezierCurveTo(-w * 0.27, top + h, -w / 2, top + h * 0.78, -w / 2, tl);
        ctx.closePath();
      };
      path();
      ctx.fillStyle = MOUTH; ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(-w, top - h);
      ctx.lineTo(w, top - h);
      ctx.lineTo(w, tl + h * 0.3);
      ctx.quadraticCurveTo(0, top + h * 0.42, -w, tl + h * 0.3);
      ctx.closePath();
      ctx.fillStyle = C.white; ctx.fill();
      ell(ctx, 0, top + h * 0.98, w * 0.3, h * 0.36, TONGUE);
      ell(ctx, -w * 0.07, top + h * 0.8, w * 0.1, h * 0.08, TONGUE_HL);
      ctx.restore();
      path();
      ctx.stroke();
      if (corners) {
        for (const sd of [-1, 1]) ell(ctx, sd * w / 2, tl, u * 0.022, u * 0.022, INK);
      }
    };

    const my = top + u * 0.03;
    if (m === 'happy') {
      D(W(0.24, 0.28), u * 0.12, false);
    } else if (m === 'grin') {
      D(W(0.3, 0.38), u * 0.15, !kidM);
    } else if (m === 'laugh') {
      D(W(0.34, 0.44), u * (kidM ? 0.18 : 0.19), !kidM);
    } else if (m === 'smile') {
      if (L.lips) {
        ell(ctx, 0, my + u * 0.035, u * 0.05, u * 0.016, L.lipCol || '#E56D85');
      }
      ctx.lineWidth = u * 0.032;
      ctx.beginPath(); ctx.arc(0, my - u * 0.1, u * 0.13, Math.PI * 0.27, Math.PI * 0.73); ctx.stroke();
    } else if (m === 'small') {
      ctx.lineWidth = u * 0.028;
      ctx.beginPath(); ctx.arc(0, my - u * 0.025, u * 0.045, Math.PI * 0.25, Math.PI * 0.75); ctx.stroke();
    } else if (m === 'wail') {
      const mp = new Path2D(); mp.ellipse(0, top + u * 0.075, W(0.13, 0.15), u * 0.085, 0, 0, Math.PI * 2);
      ctx.fillStyle = MOUTH; ctx.fill(mp);
      ctx.save(); ctx.clip(mp);
      ell(ctx, 0, top + u * 0.14, u * 0.085, u * 0.05, TONGUE);
      ctx.restore(); ctx.stroke(mp);
    } else if (m === 'sob') {
      const q = 1 + 0.06 * Math.sin(t * 34), w = W(0.25, 0.27) * q, h = u * 0.125 / q, y0 = top + u * 0.02;
      const mp = new Path2D();
      mp.moveTo(-w / 2, y0 + h * 0.62);
      mp.bezierCurveTo(-w * 0.36, y0 - h * 0.12, w * 0.36, y0 - h * 0.12, w / 2, y0 + h * 0.62);
      mp.bezierCurveTo(w * 0.42, y0 + h * 1.04, w * 0.2, y0 + h * 0.86, 0, y0 + h * 0.9);
      mp.bezierCurveTo(-w * 0.2, y0 + h * 0.86, -w * 0.42, y0 + h * 1.04, -w / 2, y0 + h * 0.62);
      mp.closePath();
      ctx.fillStyle = MOUTH; ctx.fill(mp);
      ctx.save(); ctx.clip(mp);
      ell(ctx, 0, y0 + h * 0.95, w * 0.28, h * 0.32, TONGUE);
      ctx.fillStyle = C.white; ctx.fillRect(-w, y0 - h, w * 2, h * 1.3);
      ctx.restore(); ctx.stroke(mp);
    } else if (m === 'yell' || m === 'growl') {
      const big = m === 'yell', w = W(big ? 0.3 : 0.26, big ? 0.34 : 0.3), h = u * (big ? 0.15 : 0.09), y0 = top + u * 0.015;
      const mp = new Path2D();
      mp.moveTo(-w / 2, y0 + h * 0.75);
      mp.bezierCurveTo(-w * 0.42, y0 - h * 0.08, w * 0.42, y0 - h * 0.08, w / 2, y0 + h * 0.75);
      mp.bezierCurveTo(w * 0.3, y0 + h * 1.02, -w * 0.3, y0 + h * 1.02, -w / 2, y0 + h * 0.75);
      mp.closePath();
      ctx.fillStyle = MOUTH; ctx.fill(mp);
      ctx.save(); ctx.clip(mp);
      ctx.fillStyle = C.white; ctx.fillRect(-w, y0 - h, w * 2, h * 1.28);
      ctx.fillRect(-w, y0 + h * 0.8, w * 2, h);
      if (big) ell(ctx, 0, y0 + h * 0.82, w * 0.2, h * 0.16, TONGUE);
      ctx.restore(); ctx.stroke(mp);
    } else if (m === 'o') {
      const mp = new Path2D(); mp.ellipse(0, top + u * 0.06, u * 0.055, u * 0.068, 0, 0, Math.PI * 2);
      ctx.fillStyle = MOUTH; ctx.fill(mp);
      ctx.save(); ctx.clip(mp);
      ell(ctx, 0, top + u * 0.11, u * 0.045, u * 0.032, TONGUE);
      ctx.restore(); ctx.stroke(mp);
    } else if (m === 'teeth') {
      const tw = W(0.26, 0.3), th = u * 0.1;
      rr(ctx, -tw / 2, top, tw, th, u * 0.035);
      ctx.fillStyle = C.white; ctx.fill(); ctx.stroke();
      ctx.lineWidth = u * 0.016;
      for (let i = 1; i < 5; i++) {
        ctx.beginPath(); ctx.moveTo(-tw / 2 + i * tw / 5, top); ctx.lineTo(-tw / 2 + i * tw / 5, top + th); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-tw / 2, top + th / 2); ctx.lineTo(tw / 2, top + th / 2); ctx.stroke();
    } else if (m === 'wavy') {
      ctx.lineWidth = u * 0.028;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const wx = -u * 0.11 + i * u * 0.0275, wy = my + (i % 2 ? -1 : 1) * u * 0.017;
        if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    } else if (m === 'smirk') {
      if (L.lips) ell(ctx, u * 0.02, my + u * 0.02, u * 0.045, u * 0.014, L.lipCol || '#E56D85', 0, -0.18);
      ctx.lineWidth = u * 0.032;
      ctx.beginPath(); ctx.moveTo(-u * 0.1, my + u * 0.01); ctx.quadraticCurveTo(u * 0.03, my + u * 0.04, u * 0.13, my - u * 0.035); ctx.stroke();
    } else if (m === 'flat') {
      ctx.lineWidth = u * 0.032;
      ctx.beginPath(); ctx.moveTo(-u * 0.075, my); ctx.lineTo(u * 0.075, my); ctx.stroke();
    } else if (m === 'frown') {
      ctx.lineWidth = u * 0.032;
      ctx.beginPath(); ctx.arc(0, my + u * 0.09, u * 0.095, Math.PI * 1.24, Math.PI * 1.76); ctx.stroke();
    } else if (m === 'tongue') {
      ctx.lineWidth = u * 0.032;
      ctx.beginPath(); ctx.arc(0, my - u * 0.1, u * 0.13, Math.PI * 0.27, Math.PI * 0.73); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(u * 0.005, my + u * 0.022);
      ctx.quadraticCurveTo(u * 0.045, my + u * 0.11, u * 0.09, my + u * 0.01);
      ctx.closePath();
      ctx.fillStyle = TONGUE; ctx.fill(); ctx.lineWidth = u * 0.024; ctx.stroke();
      line(ctx, [u * 0.047, my + u * 0.026, u * 0.047, my + u * 0.065], u * 0.012, '#D14B6B');
    }
    ctx.restore();
  }

  // ---------- wet eyes, eyelids and tears ----------
  // a tear drop: translucent water with a soft blue edge and one glint, never a black sticker outline
  function drop(ctx, x, y, r, lw, a = 1) {
    if (a <= 0 || r <= 0) return;
    ctx.save(); ctx.globalAlpha *= a;
    const p = new Path2D();
    p.moveTo(x, y - r * 1.9);
    p.bezierCurveTo(x + r * 0.35, y - r * 0.95, x + r, y - r * 0.5, x + r, y + r * 0.08);
    p.arc(x, y + r * 0.08, r, 0, Math.PI);
    p.bezierCurveTo(x - r, y - r * 0.5, x - r * 0.35, y - r * 0.95, x, y - r * 1.9);
    p.closePath();
    const g = ctx.createLinearGradient(x, y - r * 1.9, x, y + r);
    g.addColorStop(0, 'rgba(196,234,255,0.75)'); g.addColorStop(0.55, 'rgba(150,215,255,0.92)'); g.addColorStop(1, 'rgba(92,178,238,0.95)');
    ctx.fillStyle = g; ctx.fill(p);
    ctx.lineWidth = lw * 0.42; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(44,112,176,0.75)'; ctx.stroke(p);
    ell(ctx, x - r * 0.34, y - r * 0.1, r * 0.24, r * 0.36, 'rgba(255,255,255,0.95)', 0, 0.35);
    ctx.restore();
  }
  // water gathered in the lower part of the eye (called inside the eye's clip)
  function waterLine(ctx, x, y, rx, ry, t, sd) {
    const w = 0.04 * Math.sin(t * 7 + sd * 2);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - rx * 1.2, y + ry * (0.5 + w));
    ctx.quadraticCurveTo(x, y + ry * (0.78 - w), x + rx * 1.2, y + ry * (0.5 - w));
    ctx.lineTo(x + rx * 1.2, y + ry * 1.3); ctx.lineTo(x - rx * 1.2, y + ry * 1.3); ctx.closePath();
    ctx.fillStyle = 'rgba(120,200,255,0.6)'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - rx * 0.55, y + ry * (0.7 + w * 0.5));
    ctx.quadraticCurveTo(x - rx * 0.1, y + ry * 0.82, x + rx * 0.25, y + ry * (0.76 - w * 0.5));
    ctx.lineWidth = rx * 0.11; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
    ctx.restore();
  }
  // the bright wet rim sitting on the lower lid
  function meniscus(ctx, x, y, rx, ry, u) {
    ctx.save(); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(x, y + ry * 0.06, rx * 1.08, ry * 1.06, 0, Math.PI * 0.2, Math.PI * 0.8);
    ctx.lineWidth = u * 0.028; ctx.strokeStyle = 'rgba(132,206,255,0.9)'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y + ry * 0.05, rx * 1.08, ry * 1.06, 0, Math.PI * 0.55, Math.PI * 0.72);
    ctx.lineWidth = u * 0.01; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.stroke();
    ctx.restore();
  }
  // one tear on a cheek: it swells at the lid, runs down the face leaving a wet track, drops off the chin
  function tearRun(ctx, x, y0, chin, sd, u, lw, phase, steady) {
    const p = ((phase % 1) + 1) % 1, L = chin - y0;
    const at = k => [x + sd * u * 0.05 * Math.sin(Math.PI * Math.min(1, k) * 0.8), y0 + L * k];
    const swell = Math.min(1, p / 0.22), run = p < 0.22 ? 0 : Math.pow((p - 0.22) / 0.78, 1.5);
    const head = run * 1.16;
    const reach = steady ? 1 : Math.min(1, head);
    if (reach > 0.02) {
      const track = new Path2D();
      for (let i = 0; i <= 14; i++) { const [px, py] = at(reach * i / 14); if (i) track.lineTo(px, py); else track.moveTo(px, py); }
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.lineWidth = u * 0.03; ctx.strokeStyle = 'rgba(105,178,235,0.36)'; ctx.stroke(track);
      ctx.lineWidth = u * 0.007; ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.stroke(track);
      ctx.restore();
    }
    const [dx, dy] = at(head);
    const fall = head > 1 ? (head - 1) / 0.16 : 0;
    drop(ctx, dx, dy + u * 0.012, u * 0.034 * (0.45 + 0.55 * swell) * (1 - 0.3 * fall), lw, 1 - fall * fall);
  }
  // upper eyelid: the slant is what reads as sad (outer corner down) or angry (inner corner down)
  function lid(ctx, L, F, x, y, rx, ry, sd, u) {
    const k = F.lidK ?? 1, inX = x - sd * rx * 1.3, outX = x + sd * rx * 1.3;
    const hi = -1.02, lo = F.lid === 'angry' ? -0.18 : -0.3;
    const yIn = y + ry * (F.lid === 'angry' ? hi + (lo - hi) * k : hi), yOut = y + ry * (F.lid === 'angry' ? hi : hi + (lo - hi) * k);
    ctx.beginPath();
    ctx.moveTo(inX, y - ry * 2); ctx.lineTo(outX, y - ry * 2); ctx.lineTo(outX, yOut); ctx.lineTo(inX, yIn); ctx.closePath();
    ctx.fillStyle = L.skin; ctx.fill();
    line(ctx, [inX, yIn, outX, yOut], u * 0.03);
  }
  function hollowFace(ctx, u, hY, hw, hh, lw, t) {
    ctx.save();
    const g = ctx.createRadialGradient(0, hY + hh * 0.55, 0, 0, hY + hh * 0.55, hw * 0.5);
    g.addColorStop(0, '#2C2658'); g.addColorStop(1, '#0C0A1A');
    ctx.fillStyle = g;
    rr(ctx, -hw * 0.42, hY + hh * 0.12, hw * 0.84, hh * 0.8, u * 0.19);
    ctx.fill();
    ctx.shadowColor = '#7CF7FF'; ctx.shadowBlur = u * 0.14;
    for (const sd of [-1, 1]) ell(ctx, sd * hw * 0.18, hY + hh * 0.55, u * 0.07, u * 0.047, '#EBFCFF');
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = '#FF3DF0'; ctx.fillRect(-hw * 0.3, hY + hh * 0.72, hw * 0.22, u * 0.02);
    ctx.fillStyle = '#7CF7FF'; ctx.fillRect(hw * 0.05, hY + hh * 0.36, hw * 0.28, u * 0.018);
    ctx.restore();
  }

  function anger(ctx, x, y, r, lw) {
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = '#FF2E4D'; ctx.lineWidth = lw * 1.7; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(r * 0.24, r * 0.9); ctx.quadraticCurveTo(r * 0.3, r * 0.3, r * 0.9, r * 0.24); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- Button the dog ----------
  function drawDog(ctx, o) {
    const u = o.s, lw = Math.max(1.5, u * 0.03), t = o.t || 0;
    const F = Object.assign({}, FACES.happy, typeof o.face === 'string' ? FACES[o.face] : (o.face || {}));
    const fur = '#FFF7EC', furSh = '#E3D2BA', spot = '#E59B52', spotD = shade(spot, 0.14);

    ctx.save();
    ctx.translate(o.x, o.y);
    if (o.flip) ctx.scale(-1, 1);

    ctx.save();
    ctx.translate(u * 0.42, -u * 0.34);
    ctx.rotate(-0.88 + Math.sin(t * 14) * 0.34);
    bblock(ctx, -u * 0.075, -u * 0.4, u * 0.15, u * 0.42, u * 0.075, spot, lw, {});
    ctx.restore();

    bblock(ctx, -u * 0.46, -u * 0.84, u * 0.92, u * 0.84, u * 0.3, fur, lw * 1.05, {
      
      after: () => {
        ell(ctx, u * 0.2, -u * 0.5, u * 0.21, u * 0.17, spot);
        ell(ctx, 0, -u * 0.8, u * 0.34, u * 0.08, 'rgba(35,22,34,0.12)');
      }
    });
    for (const sd of [-1, 1]) {
      bblock(ctx, sd * u * 0.2 - u * 0.115, -u * 0.46, u * 0.23, u * 0.46, u * 0.11, fur, lw, {});
      for (let i = -1; i <= 1; i += 2) {
        line(ctx, [sd * u * 0.2 + i * u * 0.04, -u * 0.07, sd * u * 0.2 + i * u * 0.04, -u * 0.015], lw * 0.7, INK_SOFT);
      }
    }

    bblock(ctx, -u * 0.37, -u * 0.88, u * 0.74, u * 0.11, u * 0.055, C.cobalt, lw * 0.95, {});
    star(ctx, 0, -u * 0.72, u * 0.085, C.sun, lw * 0.75);

    const hy = -u * 1.56, hw = u * 1.04, hh = u * 0.88;
    for (const sd of [-1, 1]) {
      ctx.save();
      ctx.translate(sd * hw * 0.46, hy + hh * 0.12);
      ctx.rotate(sd * (0.2 + Math.sin(t * 5) * 0.05));
      bblock(ctx, -u * 0.145, 0, u * 0.29, u * 0.59, u * 0.145, spotD, lw * 1.05, {});
      ctx.restore();
    }
    bblock(ctx, -hw / 2, hy, hw, hh, u * 0.32, fur, lw * 1.12, {
      
      after: () => { ell(ctx, -hw * 0.22, hy + hh * 0.42, hw * 0.23, hh * 0.25, spot); }
    });

    const ey = hy + hh * 0.44;
    for (const sd of [-1, 1]) {
      const x = sd * hw * 0.21;
      const bDy = F.brows === 'raise' ? -u * 0.04 : F.brows === 'up' ? -u * 0.02 : 0;
      const bRot = F.brows === 'worried' ? -sd * 0.3 : F.brows === 'down' ? sd * 0.3 : 0;
      ctx.save(); ctx.translate(x, ey - u * 0.15 + bDy); ctx.rotate(bRot);
      ell(ctx, 0, 0, u * 0.058, u * 0.022, '#6A3E22');
      ctx.restore();
      if (F.eyes === 'happy' || F.eyes === 'closed') {
        ctx.beginPath(); ctx.arc(x, ey + u * 0.04, u * 0.07, Math.PI * 1.12, Math.PI * 1.88);
        ctx.lineWidth = lw * 1.4; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke();
      } else {
        ell(ctx, x, ey, u * 0.078, u * 0.095, DARK);
        ell(ctx, x - u * 0.012, ey - u * 0.038, u * 0.034, u * 0.034, C.white);
        ell(ctx, x + u * 0.026, ey + u * 0.04, u * 0.013, u * 0.013, C.white);
      }
    }

    ell(ctx, 0, hy + hh * 0.72, hw * 0.27, hh * 0.21, C.white, lw * 0.95);
    ell(ctx, 0, hy + hh * 0.625, u * 0.085, u * 0.058, DARK);
    ell(ctx, -u * 0.024, hy + hh * 0.605, u * 0.028, u * 0.016, 'rgba(255,255,255,0.78)');
    line(ctx, [0, hy + hh * 0.68, 0, hy + hh * 0.76], lw);
    ctx.beginPath();
    ctx.arc(-u * 0.062, hy + hh * 0.76, u * 0.062, 0, Math.PI * 0.9);
    ctx.moveTo(u * 0.124, hy + hh * 0.76);
    ctx.arc(u * 0.062, hy + hh * 0.76, u * 0.062, 0, Math.PI * 0.9);
    ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke();
    if (F.mouth !== 'flat' && F.mouth !== 'frown') {
      ctx.save();
      rr(ctx, -u * 0.058, hy + hh * 0.8, u * 0.116, u * 0.165, u * 0.058);
      ctx.fillStyle = '#FF789B'; ctx.fill();
      ctx.lineWidth = lw * 0.85; ctx.strokeStyle = INK; ctx.stroke();
      line(ctx, [0, hy + hh * 0.83, 0, hy + hh * 0.93], lw * 0.55, '#D14569');
      ctx.restore();
    }
    for (const sd of [-1, 1]) {
      ell(ctx, sd * hw * 0.36, hy + hh * 0.66, u * 0.064, u * 0.036, 'rgba(255,105,140,0.4)');
    }
    ctx.restore();
  }

  root.CP = {
    draw, drawDog, shoulder, dadVariants, CAST, POSES, FACES, BUILD, ARM, C, INK, INK_SOFT,
    mix, shade, light, deepen, inkOf, rgba, rr, rr4, rrPath, block, body, star, heart, ell, line, stitch,
    headOffset, totalHeight, metrics, halfWidth, scaleOf
  };
})(typeof window !== 'undefined' ? window : globalThis);
