// Curious Patch cast v5 sheets.  node render.js [name ...]  ->  out/<name>.png
const SHEETS = {};
const { C, INK } = CP;

// Per-character notes: the archetype we keep, and our original Curious Patch design
const NOTES = {
  pip:    { hue: C.cobalt,  keep: 'Hero kid: pale Roblox face, bowl hair wider than the head with drippy bangs, big ringed googly eyes', ours: 'Warm peach skin (not Roblox white). Cobalt hoodie with a gold stitched star patch, ginger bowl hair with a cowlick, soft freckles, navy pants.' },
  mina:   { hue: C.sun,     keep: 'Little sister: twin pigtails, hoodie, curved lashes, sweet but sneaky', ours: 'Buttercup-yellow hoodie with a glossy strawberry badge, berry bobbles, pink leggings, berry-sole sneakers.' },
  bean:   { hue: C.mint,    keep: 'Baby: tiny body, single hair curl, cozy onesie', ours: 'Mint onesie with a golden sun badge and coral pacifier.' },
  mom:    { hue: C.coral,   keep: 'Mom: high bun, cardigan over light top, necklace, cozy slippers', ours: 'Coral-rose cardigan, auburn bun with pleated gold scrunchie, heart locket, soft lip tint, plush duck slippers.' },
  dad:    { hue: C.kelly,   keep: 'Dad: warm tan skin, short dark hair, collared polo, khaki pants, goofy & proud', ours: 'Kelly-green polo with leather belt and gold watch, dark flat-top, chunky brown moustache (no beard), striped kelly socks.' },
  nana:   { hue: C.lilac,   keep: 'Grandma: silver hair, round glasses, knit cardigan', ours: 'Lilac chevron-knit cardigan, unified plush silver curl cloud, gold frames, flower brooch.' },
  pops:   { hue: C.teal,    keep: 'Grandpa: white hair, classic knitwear, warm mentor energy', ours: 'Bald dome with unified white side tufts, white moustache & goatee, orange tweed flat cap, teal vest + berry bow tie.' },
  leo:    { hue: C.tang,    keep: 'Best friend & rival: deep skin, backwards cap, hoodie, always winning', ours: 'Tangerine hoodie, grape LVL snapback, neon-lime neck headphones, controller chest badge.' },
  bloom:  { hue: C.grape,   keep: 'Teacher: big glasses, pencil tucked in hair, cardigan', ours: 'Grape cardigan, sleek dark bob, oversized sunshine frames, apple brooch, tucked yellow pencil.' },
  zoe:    { hue: C.magenta, keep: 'Online friend: bright fantasy hair, flashy gamer jacket', ours: 'Aqua space buns, magenta zip jacket with gold star, lilac pants, aqua-sole kicks.' },
  hollow: { hue: '#2E2B4A', keep: 'Original series mystery: the only dark-palette character', ours: 'Deep indigo hood, shadowed void face, dual glowing cyan eyes, cyan/magenta glitch emblem.' },
  noob:   { hue: '#F8D43C', keep: 'Classic Roblox noob crowd (yellow / blue / green)', ours: 'Kept iconic: yellow head and arms, blue tee, green legs, same face kit as the cast.' },
  button: { hue: '#E59B52', keep: 'Family dog: floppy ears, expressive brows, happy tongue, collar', ours: 'Cream pup with a signature caramel eye patch, cobalt collar, gold star tag, wagging tail.' },
};
const ORDER = ['pip', 'mina', 'bean', 'mom', 'dad', 'nana', 'pops', 'button', 'leo', 'bloom', 'zoe', 'hollow', 'noob'];

// ---------- shared drawing helpers ----------
function bg(c, W, H, a = '#FFF8EC', b = '#FFDCC2', rays = true) {
  const g = c.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.75);
  g.addColorStop(0, a); g.addColorStop(1, b);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (rays) {
    c.save(); c.translate(W / 2, H * 0.45); c.fillStyle = 'rgba(255,255,255,0.28)';
    for (let i = 0; i < 24; i += 2) {
      c.beginPath(); c.moveTo(0, 0);
      c.arc(0, 0, Math.max(W, H), i * Math.PI / 12, (i + 1) * Math.PI / 12);
      c.closePath(); c.fill();
    }
    c.restore();
  }
}
function confetti(c, W, H, n = 70, seed = 3) {
  let r = seed;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const cols = [C.cobalt, C.sun, C.coral, C.kelly, C.tang, C.grape, C.mint, C.magenta];
  for (let i = 0; i < n; i++) {
    const x = rnd() * W, y = rnd() * H, s = 8 + rnd() * 16, col = cols[i % cols.length];
    c.save(); c.globalAlpha = 0.55;
    if (i % 3 === 0) CP.star(c, x, y, s, col, 0);
    else if (i % 3 === 1) { c.translate(x, y); c.rotate(rnd() * 3); c.fillStyle = col; c.fillRect(-s * 0.6, -s * 0.25, s * 1.2, s * 0.5); }
    else CP.ell(c, x, y, s * 0.4, s * 0.4, col);
    c.restore();
  }
}
function txt(c, s, x, y, o = {}) {
  c.save();
  c.font = `${o.w || 400} ${o.size || 40}px ${o.font || '"Lilita One"'}`;
  c.textAlign = o.align || 'center';
  c.textBaseline = o.base || 'alphabetic';
  if (o.stroke) { c.lineWidth = o.stroke; c.strokeStyle = o.strokeCol || INK; c.lineJoin = 'round'; c.strokeText(s, x, y); }
  if (o.shadow) { c.fillStyle = o.shadow; c.fillText(s, x, y + (o.size || 40) * 0.08); }
  c.fillStyle = o.col || INK;
  c.fillText(s, x, y);
  c.restore();
}
function wrap(c, s, x, y, maxW, lh, o) {
  c.save();
  c.font = `${o.w || 500} ${o.size}px ${o.font || 'Fredoka'}`;
  const words = s.split(' ');
  let lineS = '', yy = y;
  for (const w of words) {
    const t = lineS ? lineS + ' ' + w : w;
    if (c.measureText(t).width > maxW && lineS) {
      txt(c, lineS, x, yy, Object.assign({ align: 'left', font: 'Fredoka' }, o));
      lineS = w; yy += lh;
    } else {
      lineS = t;
    }
  }
  if (lineS) txt(c, lineS, x, yy, Object.assign({ align: 'left', font: 'Fredoka' }, o));
  c.restore();
  return yy + lh;
}
function pill(c, x, y, w, h, fill, lw = 6) {
  CP.block(c, x - w / 2, y - h / 2, w, h, h / 2, fill, lw, { flat: true });
}
function title(c, W, main, sub, subCol = C.cobalt, y = 150) {
  txt(c, main, W / 2, y, { font: '"Luckiest Guy"', size: 150, col: C.sun, stroke: 26, shadow: '#C77800' });
  if (sub) {
    c.font = '400 58px "Lilita One"';
    const w = c.measureText(sub).width + 110;
    pill(c, W / 2, y + 85, w, 96, subCol, 8);
    txt(c, sub, W / 2, y + 106, { size: 58, col: C.white });
  }
}
function shadowUnder(c, x, y, w) {
  c.save(); c.fillStyle = 'rgba(70,35,45,0.16)';
  c.beginPath(); c.ellipse(x, y, w, w * 0.15, 0, 0, Math.PI * 2); c.fill();
  c.restore();
}
function drawAny(c, id, o) {
  if (id === 'button') CP.drawDog(c, Object.assign({}, o, { s: o.s * 0.95 }));
  else CP.draw(c, Object.assign({ id }, o));
}
// Exact head-centered portrait helper (works for EVERY build including baby/small/kid/adult/dog!)
function drawHeadPortrait(c, id, cx, cy, headSize, face) {
  const s = id === 'button' ? headSize * 1.02 : headSize / CP.scaleOf(id);
  if (id !== 'button') cy += headSize * 0.06;
  const footY = cy + CP.headOffset(id, s);
  if (id === 'button') CP.drawDog(c, { x: cx, y: footY, s, face });
  else CP.draw(c, { id, x: cx, y: footY, s, pose: 'idle', face });
}
// Lay a row out by each character's real width so arms and name cards never collide.
function fitRow(row, W, margin, s0, minHalf) {
  let s = s0, halves = [];
  for (let it = 0; it < 4; it++) {
    halves = row.map(([id, pose]) => Math.max(CP.halfWidth(id, id === 'button' ? s * 1.05 : s, pose), minHalf * s / s0));
    const total = halves.reduce((a, b) => a + 2 * b, 0), avail = W - 2 * margin - (row.length - 1) * 24;
    if (total <= avail) break;
    s *= avail / total;
  }
  const total = halves.reduce((a, b) => a + 2 * b, 0);
  const gap = (W - 2 * margin - total) / (row.length - 1);
  let x = margin;
  return { s, xs: halves.map(h => { const cx = x + h; x += 2 * h + gap; return cx; }) };
}
function nameCard(c, id, x, y, scale = 1) {
  const L = id === 'button' ? { name: 'Button', role: 'the family pup', tag: '' } : CP.CAST[id];
  const n = NOTES[id], w = 380 * scale, h = 132 * scale;
  CP.block(c, x - w / 2, y, w, h, 34 * scale, C.white, 6 * scale, { flat: true });
  CP.block(c, x - w / 2, y, w, 26 * scale, 12 * scale, n.hue, 5 * scale, { flat: true });
  txt(c, L.name, x, y + 78 * scale, { size: 54 * scale });
  txt(c, L.role, x, y + 116 * scale, { size: 28 * scale, font: 'Fredoka', w: 600, col: '#6B5A6E' });
}

// ---------- 01 · the family lineup (zero arm-collision spacing!) ----------
SHEETS['01_family_lineup'] = cv => {
  const W = cv.width = 3840, H = cv.height = 2160, c = cv.getContext('2d');
  bg(c, W, H); confetti(c, W, H, 90);
  title(c, W, 'CURIOUS PATCH', 'MEET THE PATCH FAMILY');

  // stage floor
  c.save();
  c.fillStyle = '#FFC6AC';
  c.beginPath(); c.ellipse(W / 2, 1720, 2060, 255, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.72)'; c.lineWidth = 10; c.setLineDash([30, 22]);
  c.beginPath(); c.ellipse(W / 2, 1720, 1930, 212, 0, 0, Math.PI * 2); c.stroke();
  c.restore();

  // Clean non-colliding lineup poses so every silhouette reads clearly
  const row = [
    ['pops',   'idle',  'happy'],
    ['nana',   'hips',  'laugh'],
    ['dad',    'hips',  'grin'],
    ['pip',    'cheer', 'grin'],
    ['bean',   'cheer', 'laugh'],
    ['mina',   'wave',  'wink'],
    ['mom',    'hips',  'happy'],
    ['button', null,    'happy'],
  ];
  const gy = 1640, { s, xs } = fitRow(row, W, 70, 236, 196);
  row.forEach(([id, pose, face], i) => {
    const x = xs[i];
    shadowUnder(c, x, gy, id === 'bean' ? 120 : 190);
    drawAny(c, id, { x, y: gy, s: id === 'button' ? s * 1.05 : s, pose, face, t: 0.2 });
    nameCard(c, id, x, gy + 60, 0.98);
  });
  txt(c, 'one blocky build for the whole family  ·  one dominant colour per character  ·  big readable faces', W / 2, H - 50, {
    size: 44, font: 'Fredoka', w: 600, col: '#8A6A6A'
  });
};

// ---------- 02 · friends, rivals & the world ----------
SHEETS['02_friends_world'] = cv => {
  const W = cv.width = 3840, H = cv.height = 2160, c = cv.getContext('2d');
  bg(c, W, H, '#F3F7FF', '#CFE0FF'); confetti(c, W, H, 80, 11);
  title(c, W, 'CURIOUS PATCH', 'FRIENDS, RIVALS & THE SERVER', C.grape);

  for (let i = 0; i < 16; i++) {
    const x = 160 + i * 240 + (i % 2) * 60;
    c.save(); c.globalAlpha = 0.55;
    CP.draw(c, { id: 'noob', x, y: 1240 + (i % 2) * 30, s: 120, pose: i % 3 ? 'cheer' : 'idle', face: ['grin', 'shock', 'happy', 'laugh'][i % 4] });
    c.restore();
  }
  c.save(); c.fillStyle = '#BFD3FF';
  c.beginPath(); c.ellipse(W / 2, 1800, 2000, 190, 0, 0, Math.PI * 2); c.fill();
  c.restore();

  const row = [
    ['leo',    'hips',  'smug'],
    ['bloom',  'hips',  'scheme'],
    ['zoe',    'wave',  'laugh'],
    ['hollow', 'idle',  'blank'],
    ['noob',   'cheer', 'grin'],
  ];
  const gy = 1680, { s, xs } = fitRow(row, W, 300, 290, 200);
  row.forEach(([id, pose, face], i) => {
    const x = xs[i];
    shadowUnder(c, x, gy, 225);
    drawAny(c, id, { x, y: gy, s, pose, face, t: 0.3 });
    nameCard(c, id, x, gy + 70);
  });
};

// ---------- 03 · one model sheet per character (fixed exact head centering!) ----------
const FACE_SET = ['happy', 'grin', 'laugh', 'shock', 'sad', 'cry', 'angry', 'smug', 'love', 'starry', 'worried', 'sleepy'];
function modelSheet(id) {
  return cv => {
    const W = cv.width = 3200, H = cv.height = 1800, c = cv.getContext('2d');
    const n = NOTES[id];
    const L = id === 'button' ? { name: 'Button', role: 'the family pup', tag: '@ButtonBarks' } : CP.CAST[id];
    bg(c, W, H, '#FFFAF2', CP.light(n.hue, 0.32), true);

    // hero panel
    c.save(); c.fillStyle = CP.light(n.hue, 0.24); c.globalAlpha = 0.55;
    c.beginPath(); c.arc(640, 980, 560, 0, Math.PI * 2); c.fill(); c.restore();
    shadowUnder(c, 640, 1560, 255);
    drawAny(c, id, { x: 640, y: 1560, s: id === 'button' ? 410 : 300, pose: 'idle', face: 'happy' });
    txt(c, L.name.toUpperCase(), 80, 150, { align: 'left', font: '"Luckiest Guy"', size: 130, col: n.hue === '#2E2B4A' ? '#7CF7FF' : n.hue, stroke: 22 });
    txt(c, `${L.role}${L.tag ? '   ·   ' + L.tag : ''}`, 84, 222, { align: 'left', size: 50, font: 'Fredoka', w: 600, col: '#5A4A5E' });

    // expressions grid (exact head framing via CP.headOffset)
    const ex = 1300, ey = 120, cw = 310, ch = 330;
    txt(c, 'EXPRESSIONS', ex, ey + 20, { align: 'left', size: 56 });
    FACE_SET.forEach((f, i) => {
      const cx = ex + (i % 6) * cw, cy = ey + 50 + Math.floor(i / 6) * ch;
      const bw = cw - 24, bh = ch - 30;
      CP.block(c, cx, cy, bw, bh, 36, C.white, 6, { flat: true });
      c.save(); CP.rr(c, cx + 3, cy + 3, bw - 6, bh - 6, 34); c.clip();
      drawHeadPortrait(c, id, cx + bw / 2, cy + 126, id === 'mina' ? 140 : 158, f);
      c.fillStyle = CP.light(n.hue, 0.32); c.fillRect(cx, cy + bh - 62, cw, 70);
      c.restore();
      CP.rr(c, cx, cy, bw, bh, 36); c.lineWidth = 6; c.strokeStyle = INK; c.stroke();
      txt(c, f, cx + bw / 2, cy + bh - 16, { size: 36, col: INK, font: 'Fredoka', w: 700 });
    });

    // poses
    const py = 860; txt(c, 'POSES', ex, py + 30, { align: 'left', size: 56 });
    const poses = id === 'button'
      ? [['happy'], ['laugh'], ['shock'], ['sleepy']]
      : [['wave', 'grin'], ['cheer', 'starry'], ['point', 'smug'], ['run', 'shock'], ['shrug', 'worried']];
    // lay poses out by real arm reach so a pointing arm never touches its neighbour
    const pfit = id === 'button' ? null : fitRow(poses.map(([p]) => [id, p]), ex + W - 70, ex, 136, 110);
    poses.forEach(([p, f], i) => {
      const x = pfit ? pfit.xs[i] : ex + 170 + i * 370, y = py + 520;
      shadowUnder(c, x, y, 118);
      if (id === 'button') CP.drawDog(c, { x, y, s: 215, face: p, t: i * 0.3 });
      else CP.draw(c, { id, x, y, s: pfit.s, pose: p, face: f, t: 0.2 });
      txt(c, p, x, y + 60, { size: 36, col: '#5A4A5E', font: 'Fredoka', w: 700 });
    });

    // palette swatches
    const pal = id === 'button'
      ? [['fur', '#FFF7EC'], ['patch', '#E59B52'], ['collar', C.cobalt], ['tag', C.sun], ['tongue', '#FF789B']]
      : [['skin', L.skin], ['hair', L.hairCol], ['top', L.shirt], ['sleeve', L.sleeve], ['pants', L.pants], ['shoes', L.shoes],
         ['accent', L.emblemCol || L.scrunchie || L.bobble || L.capCol || L.glasses || L.cap || L.bowtie || L.locket || L.watch || L.collar || L.strings]].filter(p => p[1]);
    const sy = 1500; txt(c, 'PALETTE', ex, sy, { align: 'left', size: 56 });
    pal.forEach(([k, col], i) => {
      const x = ex + i * 255;
      CP.block(c, x, sy + 25, 225, 110, 26, col, 6, { flat: true });
      txt(c, k, x + 112, sy + 170, { size: 30, font: 'Fredoka', w: 700, col: '#5A4A5E' });
      txt(c, col.toUpperCase(), x + 112, sy + 205, { size: 28, font: 'Montserrat', w: 700, col: '#8A7A8E' });
    });

    // notes box
    const nx = 80, probe = document.createElement('canvas').getContext('2d');
    const endY = wrap(probe, 'Ours: ' + n.ours, nx + 10, wrap(probe, 'Identity kept: ' + n.keep, nx + 10, 330, 1100, 44, { size: 33, w: 600 }) + 8, 1100, 44, { size: 33, w: 700 });
    CP.block(c, nx - 20, 270, 1140, endY - 270 - 10, 34, 'rgba(255,255,255,0.88)', 5, { flat: true });
    const yy = wrap(c, 'Identity kept: ' + n.keep, nx + 10, 330, 1100, 44, { size: 33, w: 600, col: '#5A4A5E' });
    wrap(c, 'Ours: ' + n.ours, nx + 10, yy + 8, 1100, 44, { size: 33, w: 700, col: INK });
  };
}
ORDER.forEach((id, i) => { SHEETS[`03_model_${String(i + 1).padStart(2, '0')}_${id}`] = modelSheet(id); });

// ---------- 04 · expression bible (main five, exact head centering!) ----------
SHEETS['04_expressions'] = cv => {
  const fs = Object.keys(CP.FACES), ids = ['pip', 'mina', 'mom', 'dad', 'leo'];
  const W = cv.width = 3600, H = cv.height = 2000, c = cv.getContext('2d');
  bg(c, W, H, '#FFFDF7', '#FFE7D2', false);
  title(c, W, 'EXPRESSIONS', 'BROWS + EYES + MOUTH CARRY EVERY BEAT', C.coral, 130);
  const cw = 196, ch = 300, x0 = 215, y0 = 330;
  ids.forEach((id, r) => {
    txt(c, CP.CAST[id].name, 108, y0 + r * ch + 165, { size: 46, col: NOTES[id].hue, stroke: 10 });
    fs.forEach((f, i) => {
      const x = x0 + i * cw, y = y0 + r * ch, bw = cw - 12, bh = ch - 22;
      CP.block(c, x, y, bw, bh, 26, C.white, 5, { flat: true });
      c.save(); CP.rr(c, x + 3, y + 3, bw - 6, bh - 6, 24); c.clip();
      drawHeadPortrait(c, id, x + bw / 2, y + bh * 0.52, id === 'mina' ? 112 : 128, f);
      c.restore();
      if (r === 0) txt(c, f, x + bw / 2, y0 - 16, { size: 30, font: 'Fredoka', w: 700, col: '#5A4A5E' });
    });
  });
};

// ---------- 05 · colour psychology board ----------
SHEETS['05_color_psychology'] = cv => {
  const W = cv.width = 3600, H = cv.height = 2100, c = cv.getContext('2d');
  bg(c, W, H, '#FFFDF7', '#FFE9D6', false);
  title(c, W, 'COLOUR RULES', "WHY KIDS CAN'T LOOK AWAY", C.berry, 130);

  const cx = 900, cy = 1180, R = 600, wheel = ['pip', 'zoe', 'mom', 'leo', 'mina', 'dad', 'bean', 'pops', 'nana', 'bloom'];
  c.save(); c.lineWidth = 120;
  for (let i = 0; i < 360; i += 2) {
    c.strokeStyle = `hsl(${i},85%,62%)`;
    c.beginPath(); c.arc(cx, cy, R - 60, (i - 92) * Math.PI / 180, (i - 89) * Math.PI / 180); c.stroke();
  }
  c.restore();
  c.save(); c.fillStyle = '#FFFDF7'; c.beginPath(); c.arc(cx, cy, R - 130, 0, Math.PI * 2); c.fill(); c.restore();

  const hueOf = id => {
    const hex = NOTES[id].hue.replace('#', '');
    const n = parseInt(hex, 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let hh = 0;
    if (d) hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return ((hh * 60) + 360) % 360;
  };
  const ang = wheel.map(id => ({ id, h: hueOf(id), p: hueOf(id) })).sort((p, q) => p.h - q.h);
  for (let it = 0; it < 400; it++) {
    for (let i = 0; i < ang.length; i++) {
      const A = ang[i], Bq = ang[(i + 1) % ang.length];
      let gap = (Bq.p - A.p + 360) % 360;
      if (gap < 34) { const k = (34 - gap) / 2 * 0.5; A.p -= k; Bq.p += k; }
    }
  }
  const placed = Object.fromEntries(ang.map(a => [a.id, a.p]));
  wheel.forEach(id => {
    const a = (placed[id] - 90) * Math.PI / 180, x = cx + Math.cos(a) * (R - 60), y = cy + Math.sin(a) * (R - 60);
    c.save(); c.beginPath(); c.arc(x, y, 92, 0, Math.PI * 2);
    c.fillStyle = C.white; c.fill(); c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); c.clip();
    drawHeadPortrait(c, id, x, y + 8, id === 'mina' ? 104 : 118, 'grin');
    c.restore();
  });

  txt(c, 'every character', cx, cy - 30, { size: 64 });
  txt(c, 'owns ONE hue', cx, cy + 50, { size: 64, col: C.berry });
  txt(c, 'so kids name them by colour first', cx, cy + 120, { size: 36, font: 'Fredoka', w: 600, col: '#6B5A6E' });

  const rules = [
    ['1 · Bright figure, soft ground', 'Characters sit at saturation 70-90 % and brightness 85-100 %. Rooms stay pastel (saturation 10-35 %). The eye locks straight onto the character in under 200 ms.'],
    ['2 · Complementary pairs in every two-shot', 'Pip cobalt with Mina sunshine, Leo tangerine with Pip cobalt, Mom coral with Dad green. Opposite hues side by side give maximum colour contrast.'],
    ['3 · Soft toy shading', 'Every block gets a light-to-dark diagonal gradient, a shaded right edge and one small gloss streak. Shadows shift warm or plum instead of grey.'],
    ['4 · Baby schema faces', 'Big square heads (about 1/3 of height), kid eyes a quarter of the head wide with thick rings, soft blush, thick brows and wide open mouths read as lovable in a split second.'],
    ['5 · Clean silhouette hierarchy', 'Outer outlines stay bold (#231622) while pockets, stitches, laces, and hair creases drop to fine soft ink (#453143) so frames never look noisy on mobile.'],
    ['6 · Warm espresso-plum ink', 'Deep warm ink (#231622) plus soft ambient-occlusion shadows under hair bangs and chins keeps the cartoon plush and studio-finished.'],
  ];
  let y = 380; const rx = 1720;
  rules.forEach(([h, b]) => {
    CP.block(c, rx, y, 1760, 255, 34, C.white, 6, { flat: true });
    txt(c, h, rx + 40, y + 70, { align: 'left', size: 50, col: C.cobalt });
    wrap(c, b, rx + 40, y + 125, 1680, 44, { size: 33, w: 600, col: '#4A3A4E' });
    y += 280;
  });
};

// ---------- 06 · NEW high-res face, eyes, lips & Dad beard QA sheet ----------
SHEETS['06_face_closeup_qa'] = cv => {
  const W = cv.width = 3840, H = cv.height = 2160, c = cv.getContext('2d');
  bg(c, W, H, '#FFFDF7', '#FFEAD6', false);
  title(c, W, 'FACE CLOSE-UPS', 'EYES · BROWS · MOUTHS · HAIR · SKIN TONES', C.kelly, 145);

  const cards = [
    ['pip',    'grin',   'Pip — bowl hair + ringed eyes'],
    ['mina',   'wink',   'Mina — pigtails + lashes'],
    ['mom',    'happy',  'Mom — bun + cheek curls'],
    ['dad',    'grin',   'Dad — flat-top + moustache'],
    ['dad',    'shock',  'Dad — shock'],
    ['leo',    'smug',   'Leo — smug + LVL cap'],
    ['nana',   'laugh',  'Nana — silver curls + glasses'],
    ['button', 'happy',  'Button — the family pup'],
  ];
  const cols = 4, cw = 870, ch = 820, x0 = 180, y0 = 340, gapX = 30, gapY = 40;
  cards.forEach(([id, face, label], i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = x0 + col * (cw + gapX), y = y0 + row * (ch + gapY);
    const hue = NOTES[id].hue;
    CP.block(c, x, y, cw, ch, 44, C.white, 8, { flat: true });
    c.save(); CP.rr(c, x + 4, y + 4, cw - 8, ch - 8, 40); c.clip();
    // soft pastel halo behind giant head
    c.fillStyle = CP.light(hue, 0.36);
    c.beginPath(); c.arc(x + cw / 2, y + 365, 310, 0, Math.PI * 2); c.fill();
    drawHeadPortrait(c, id, x + cw / 2, y + 380, id === 'mina' ? 380 : 410, face);
    // label banner
    c.fillStyle = CP.light(hue, 0.28); c.fillRect(x, y + ch - 110, cw, 115);
    c.restore();
    CP.rr(c, x, y, cw, ch, 44); c.lineWidth = 8; c.strokeStyle = INK; c.stroke();
    txt(c, label, x + cw / 2, y + ch - 42, { size: 36, font: 'Fredoka', w: 700, col: INK });
  });
};

// ---------- solo transparent exports ----------
function soloDraw(cv, id) {
  cv.width = 960; cv.height = 1160;
  const c = cv.getContext('2d');
  c.clearRect(0, 0, cv.width, cv.height);
  drawAny(c, id, { x: 480, y: 1110, s: id === 'button' ? 380 : 300, pose: 'idle', face: 'happy' });
}

// ---------- v7 reference-matched dev sheets (same framing as .work/v7/ref and v12 frames) ----------
// Works with the v5 cast too (fallbacks), so the same sheet renders BEFORE and NOW.
const _armGeo = (id, s) => {
  const g = CP.metrics(id, s);
  return { g, ay: g.ay ?? (g.tY + g.armW * 0.42), len: g.armL ?? (g.armH - g.armW * 0.42) };
};
// rigid reach (motion.js _rigid): shoulder angle + foreshortening so the hand lands on a local target
function rigidReach(id, s, side, tx, ty) {
  const { g, ay, len } = _armGeo(id, s);
  const dx = tx - side * g.px, dy = ty - ay, d = Math.hypot(dx, dy);
  const sc = Math.max(0.38, Math.min(1.05, d / (len * 0.86)));
  return side < 0 ? { aL: Math.atan2(-dx, dy), sL: sc } : { aR: Math.atan2(dx, dy), sR: sc };
}
const _headC = (id, s) => { const g = CP.metrics(id, s); return [0, g.hY + g.hh * 0.5, g.u]; };
const OVERHEAD = {
  // v12/f_040: hands flat on the cheeks, upright (a wrist turn), elbows out
  cheeks:   (id, s) => {
    const [hx, hy, u] = _headC(id, s);
    const p = Object.assign({ front: true, overHead: true }, rigidReach(id, s, -1, hx - u * 0.42, hy + u * 0.24), rigidReach(id, s, 1, hx + u * 0.42, hy + u * 0.24));
    const up = a => { let w = -(Math.PI + a); w = Math.atan2(Math.sin(w), Math.cos(w)); return w * 0.85; };
    p.wL = up(p.aL); p.wR = up(p.aR);
    return p;
  },
  facepalm: (id, s) => { const [hx, hy, u] = _headC(id, s); return Object.assign({ front: true, overHead: true, aL: 0.12 }, rigidReach(id, s, 1, hx + u * 0.08, hy + u * 0.1)); },
  cry:      (id, s) => { const [hx, hy, u] = _headC(id, s); return Object.assign({ front: true, overHead: true }, rigidReach(id, s, -1, hx - u * 0.2, hy + u * 0.08), rigidReach(id, s, 1, hx + u * 0.2, hy + u * 0.08)); },
  chin:     (id, s) => { const [hx, hy, u] = _headC(id, s); return Object.assign({ front: true, overHead: true, aL: 0.12 }, rigidReach(id, s, 1, hx + u * 0.22, hy + u * 0.5)); },
};
// a gold mallet held by the handle (L5_81's hammer, our own design: no lettering)
function MALLET(c, w, u, lw) {
  c.save();
  c.rotate(0.72);
  CP.block(c, -w * 0.09, -u * 1.0, w * 0.18, u * 1.32, w * 0.09, '#9A5A2E', lw * 0.85, { noHL: true, side: 0.3, ink: '#4A2A1A' });
  c.translate(0, -u * 1.02); c.rotate(Math.PI / 2);
  CP.block(c, -u * 0.34, -u * 0.17, u * 0.68, u * 0.34, u * 0.1, '#FFC62E', lw, { side: 0.18, hlA: 0.5, hlW: 0.1, hlL: 0.3, ink: '#8A5A10' });
  CP.block(c, -u * 0.4, -u * 0.2, u * 0.1, u * 0.4, u * 0.04, '#F0A818', lw * 0.8, { noHL: true, ink: '#8A5A10' });
  CP.block(c, u * 0.3, -u * 0.2, u * 0.1, u * 0.4, u * 0.04, '#F0A818', lw * 0.8, { noHL: true, ink: '#8A5A10' });
  c.restore();
}
// place a character so its head (chin centre) lands at (cx, chinY) with head width hw px
function placeByHead(id, hw, cx, chinY) {
  const s = hw / CP.scaleOf(id), g = CP.metrics(id, s);
  return { s, x: cx, y: chinY - (g.hY + g.hh) };
}
function _sky(c, W, H, a, b, ground) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (ground) { c.fillStyle = ground; c.fillRect(0, H * 0.82, W, H * 0.18); }
}
// (a) Dad CU like L6_427: 1280x720, head 332 px wide (0.26 W), chin at y 452, worried + sweat
SHEETS._ref_dadcu = cv => {
  const W = cv.width = 1280, H = cv.height = 720, c = cv.getContext('2d');
  _sky(c, W, H, '#F0A07A', '#FFD49A');
  const p = placeByHead('dad', 332, 640, 452);
  CP.draw(c, Object.assign({ id: 'dad', pose: { aL: 0.16, aR: 0.16 }, face: 'worried', t: 0.3 }, p));
};
// (b) Dad MS like L5_81: head 241 px, body leaning ~6 deg, head tilted ~12 deg, mallet in the right hand
SHEETS._ref_dadms = cv => {
  const W = cv.width = 1280, H = cv.height = 720, c = cv.getContext('2d');
  _sky(c, W, H, '#CFE3F5', '#EEF4FA');
  c.fillStyle = '#E8D3B4'; c.fillRect(0, 560, W, 160);
  const p = placeByHead('dad', 241, 600, 398);
  CP.draw(c, Object.assign({ id: 'dad', pose: { aL: 0.22, aR: 0.05 }, face: { eyes: 'half', brows: 'worried', mouth: 'wavy', sweat: true }, t: 0.3,
    lean: 0.1, headTilt: 0.12, hold: { hand: 'R', under: true, follow: 0, draw: MALLET } }, p));
};
// (c) Mom MS like v12/f_112 (720x1280): head 310 px, chin at y 663, arms flung out, shock
SHEETS._ref_mom_ms = cv => {
  const W = cv.width = 720, H = cv.height = 1280, c = cv.getContext('2d');
  _sky(c, W, H, '#F3D9F2', '#FCE9C8');
  const p = placeByHead('mom', 310, 400, 663);
  CP.draw(c, Object.assign({ id: 'mom', pose: { aL: 0.92, aR: 0.6 }, face: 'shock', t: 0.3 }, p));
};
// (d) Mom hands on cheeks like v12/f_040 (720x1280): head 135 px, chin at y 740
SHEETS._ref_mom_cheeks = cv => {
  const W = cv.width = 720, H = cv.height = 1280, c = cv.getContext('2d');
  _sky(c, W, H, '#BFE0F2', '#E9F4FA');
  c.fillStyle = '#C98F5A'; c.fillRect(0, 860, W, 420);
  const p = placeByHead('mom', 135, 207, 740);
  CP.draw(c, Object.assign({ id: 'mom', pose: OVERHEAD.cheeks('mom', p.s), face: 'shock', t: 0.3 }, p));
};
// (e) the family lineup, front view, idle
const LINEUP = ['pip', 'mina', 'bean', 'mom', 'dad', 'nana', 'pops', 'leo', 'bloom', 'zoe'];
SHEETS._ref_lineup = cv => {
  const W = cv.width = 2400, H = cv.height = 640, c = cv.getContext('2d');
  _sky(c, W, H, '#FFF6EA', '#FFE3CC');
  const gy = 590, { s, xs } = fitRow(LINEUP.map(id => [id, 'idle']), W, 50, 190, 120);
  LINEUP.forEach((id, i) => { shadowUnder(c, xs[i], gy, 110); CP.draw(c, { id, x: xs[i], y: gy, s, pose: 'idle', face: 'happy', t: 0.2 }); });
};
SHEETS._ref = cv => {
  const W = cv.width = 2640, H = cv.height = 2180, c = cv.getContext('2d');
  c.fillStyle = '#1B1B22'; c.fillRect(0, 0, W, H);
  const tile = (name, x, y, w, h, label) => {
    const t = document.createElement('canvas'); SHEETS[name](t);
    c.drawImage(t, x, y, w, h);
    txt(c, label, x + 14, y + 40, { size: 32, align: 'left', col: '#fff', stroke: 6, font: 'Fredoka', w: 700 });
  };
  tile('_ref_dadcu', 20, 20, 1280, 720, '(a) Dad CU  (L6_427)');
  tile('_ref_dadms', 1320, 20, 1280, 720, '(b) Dad MS + mallet  (L5_81)');
  tile('_ref_mom_ms', 20, 760, 405, 720, '(c) Mom MS');
  tile('_ref_mom_cheeks', 445, 760, 405, 720, '(d) Mom cheeks');
  tile('_ref_lineup', 870, 760, 1750, 656, '(e) lineup');
};
// every pose on Pip, Mom and Dad: POSES, the overHead face touches, soft elbows/knees, foreshortening,
// wrists, a held prop
SHEETS._poses = cv => {
  const P = [
    ['idle', 'idle'], ['wave', 'wave'], ['cheer', 'cheer'], ['point', 'point'], ['shrug', 'shrug'], ['hips', 'hips'],
    ['think', 'think'], ['run', 'run'], ['hug', 'hug'], ['jump', 'jump'], ['sit', 'sit'], ['cross', 'cross'],
    ['cheeks', 'oh:cheeks'], ['facepalm', 'oh:facepalm'], ['cry', 'oh:cry'], ['chin', 'oh:chin'],
    ['soft elbows', { aL: 0.5, eL: 1.3, aR: 0.9, eR: -1.1 }], ['soft knees', { aL: 0.2, aR: 0.2, lL: 0.5, kL: 0.9, lR: -0.1, kR: 0.4 }],
    ['wrist', { aL: 0.7, wL: 0.5, aR: 1.4, wR: -0.5 }], ['foreshort', { aL: 1.4, sL: 0.5, aR: 2.4, sR: 0.6 }],
    ['hold', 'idle'], ['elbow+wrist', { aR: 1.0, eR: 1.4, wR: 0.4, aL: 0.12 }],
  ];
  const FACE = { cheeks: 'shock', facepalm: 'sad', cry: 'cry', chin: 'smug', run: 'shock', jump: 'laugh', cheer: 'starry', wave: 'grin', shrug: 'worried', hips: 'smug', think: 'smug' };
  const ids = ['pip', 'mom', 'dad'], cols = 11, cw = 330, rh = 600;
  const W = cv.width = cols * cw + 40, H = cv.height = ids.length * 2 * rh + 20, c = cv.getContext('2d');
  c.fillStyle = '#FFF4E6'; c.fillRect(0, 0, W, H);
  ids.forEach((id, r) => {
    const s = 150;
    for (let half = 0; half < 2; half++) {
      const row = r * 2 + half, y0 = 10 + row * rh, gy = y0 + rh - 95;
      c.fillStyle = r % 2 ? '#FBE7D2' : '#FFEEDD'; c.fillRect(0, y0, W, rh);
      P.slice(half * cols, half * cols + cols).forEach(([lab, pose], i) => {
        const x = 20 + i * cw + cw / 2;
        let ps = pose;
        if (typeof pose === 'string' && pose.startsWith('oh:')) ps = OVERHEAD[pose.slice(3)](id, s);
        const hold = lab === 'hold' ? { hand: 'R', under: true, follow: 0, draw: MALLET } : null;
        shadowUnder(c, x, gy, 95);
        CP.draw(c, { id, x, y: gy, s, pose: ps, face: FACE[lab] || 'happy', t: 0.2, hold });
        txt(c, `${id} ${lab}`, x, gy + 70, { size: 32, font: 'Fredoka', w: 700, col: '#5A4A5E' });
      });
    }
  });
};

// ---------- dev sheets ----------
SHEETS._test = cv => {
  cv.width = 2600; cv.height = 1500; const c = cv.getContext('2d');
  c.fillStyle = '#FFF3E3'; c.fillRect(0, 0, cv.width, cv.height);
  ['pip', 'mina', 'bean', 'mom', 'dad', 'nana', 'pops'].forEach((id, i) => CP.draw(c, { id, x: 200 + i * 360, y: 700, s: 200, face: 'happy' }));
  CP.drawDog(c, { x: 2450, y: 700, s: 200 });
  ['leo', 'bloom', 'zoe', 'hollow', 'noob'].forEach((id, i) => CP.draw(c, { id, x: 200 + i * 360, y: 1420, s: 200, face: ['grin', 'smug', 'laugh', 'blank', 'shock'][i] }));
};

SHEETS._faces = cv => {
  cv.width = 2720; cv.height = 1700; const c = cv.getContext('2d');
  c.fillStyle = '#FFF3E3'; c.fillRect(0, 0, cv.width, cv.height);
  const fs = Object.keys(CP.FACES).slice(0, 16), ids = ['pip', 'mom', 'dad', 'leo'];
  ids.forEach((id, r) => fs.forEach((f, i) => {
    c.save(); c.beginPath(); c.rect(i * 170, r * 425, 170, 425); c.clip();
    drawHeadPortrait(c, id, 85 + i * 170, r * 425 + 210, 145, f);
    c.restore();
    c.fillStyle = '#333'; c.font = '600 20px Fredoka'; c.fillText(f, 8 + i * 170, r * 425 + 414);
  }));
};
// regression check for the v7 brow-sign fix: angry = inner ends down, worried / sad / cry = inner ends up
SHEETS._brows = cv => {
  cv.width = 1500; cv.height = 420; const c = cv.getContext('2d'); c.fillStyle = '#FFF3E3'; c.fillRect(0, 0, 1500, 420);
  ['angry', 'worried', 'sad', 'cry', 'scheme'].forEach((f, i) => { drawHeadPortrait(c, i % 2 ? 'dad' : 'pip', 150 + i * 300, 200, 230, f); txt(c, f, 150 + i * 300, 400, { size: 30 }); });
};
