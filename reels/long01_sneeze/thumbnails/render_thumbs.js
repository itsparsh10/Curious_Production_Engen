const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const EP = path.resolve('.work/long01_elevenlabs');
const OUT = path.resolve('reels/long01_sneeze/thumbnails');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch({ headless: true });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('console', m => { if (m.type() === 'error') console.log('PAGE ERR:', m.text()); });
  await p.goto('file://' + EP + '/web/index.html', { waitUntil: 'load' });
  await p.evaluate(async () => {
    await document.fonts.load('400 140px "Lilita One"');
    await document.fonts.load('400 140px "Luckiest Guy"');
    await document.fonts.load('700 60px "Fredoka"');
    await document.fonts.ready;
  });

  const thumbs = await p.evaluate(() => {
    const TW = 1280, TH = 720;
    const mk = (w = TW, h = TH) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const INK = '#21132B';

    function drawEngineBg(ctx, setOpts = {}) {
      const bg = mk(W, H), bx = bg.getContext('2d');
      SETS.v18world(bx, { x: CX, y: CY, z: 1 }, 0.3, Object.assign({ world: 'patchPark', time: 'afternoon' }, setOpts));
      ctx.drawImage(bg, 0, 0, W, H, 0, 0, TW, TH);
    }

    function drawBurstBg(ctx, c0, c1, c2, cx = TW * 0.5, cy = TH * 0.55, rays = 20) {
      const g = ctx.createRadialGradient(cx, cy, 40, cx, cy, TW * 0.85);
      g.addColorStop(0, c0); g.addColorStop(0.55, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g; ctx.fillRect(0, 0, TW, TH);
      ctx.save(); ctx.translate(cx, cy);
      for (let i = 0; i < rays; i++) {
        const a0 = (i / rays) * Math.PI * 2;
        const a1 = a0 + (Math.PI * 2) / rays / 2;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a0) * TW * 1.4, Math.sin(a0) * TW * 1.4);
        ctx.lineTo(Math.cos(a1) * TW * 1.4, Math.sin(a1) * TW * 1.4);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fill();
      }
      ctx.restore();
    }

    function addVignette(ctx, alpha = 0.28) {
      const g = ctx.createRadialGradient(TW * 0.5, TH * 0.5, TH * 0.42, TW * 0.5, TH * 0.5, TW * 0.72);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(18,8,34,${alpha})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, TW, TH);
    }

    function drawCharSticker(ctx, opts, stickerW = 10, shadow = true) {
      const raw = mk(TW, TH), rx = raw.getContext('2d');
      CP.draw(rx, opts);
      if (opts.hat) V18.hatOn(rx, opts, opts.hat);
      if (stickerW > 0) {
        const sil = mk(TW, TH), sx = sil.getContext('2d');
        sx.drawImage(raw, 0, 0);
        sx.globalCompositeOperation = 'source-in';
        sx.fillStyle = '#FFFFFF';
        sx.fillRect(0, 0, TW, TH);

        const outline = mk(TW, TH), ox = outline.getContext('2d');
        const steps = 20;
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          ox.drawImage(sil, Math.cos(a) * stickerW, Math.sin(a) * stickerW);
        }
        if (shadow) {
          const sh = mk(TW, TH), shx = sh.getContext('2d');
          shx.drawImage(outline, 0, 0);
          shx.globalCompositeOperation = 'source-in';
          shx.fillStyle = 'rgba(18,8,30,0.45)';
          shx.fillRect(0, 0, TW, TH);
          ctx.drawImage(sh, 6, 9);
        }
        ctx.drawImage(outline, 0, 0);
      }
      ctx.drawImage(raw, 0, 0);
    }

    function drawCrowd(ctx, cfg) {
      const c = mk(W, H), x = c.getContext('2d');
      V18.clones(x, { x: CX, y: CY, z: 1 }, 0.3, cfg);
      ctx.drawImage(c, 0, 0, W, H, 0, 0, TW, TH);
    }

    function drawTitle(ctx, txt, x, y, size, opts = {}) {
      const font = opts.font || 'Luckiest Guy';
      const topC = opts.topC || '#FFF77A';
      const botC = opts.botC || '#FF8A00';
      const rot = opts.rot || 0;
      const whiteRim = opts.whiteRim ?? true;
      ctx.save();
      ctx.translate(x, y);
      if (rot) ctx.rotate(rot);
      ctx.font = `400 ${size}px "${font}"`;
      ctx.textAlign = opts.align || 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.lineWidth = size * 0.28;
      ctx.strokeStyle = 'rgba(18,6,30,0.65)';
      ctx.strokeText(txt, 5, 9);
      if (whiteRim) {
        ctx.lineWidth = size * 0.30;
        ctx.strokeStyle = '#FFFFFF';
        ctx.strokeText(txt, 0, 0);
      }
      ctx.lineWidth = size * 0.20;
      ctx.strokeStyle = INK;
      ctx.strokeText(txt, 0, 0);
      const g = ctx.createLinearGradient(0, -size * 0.45, 0, size * 0.45);
      g.addColorStop(0, topC);
      g.addColorStop(1, botC);
      ctx.fillStyle = g;
      ctx.fillText(txt, 0, 0);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillText(txt, 0, -size * 0.03);
      ctx.restore();
    }

    function rr(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }

    function drawPill(ctx, x, y, w, h, bg, text, sub, txtCol = '#FFFFFF', iconKind = null) {
      ctx.save();
      ctx.fillStyle = 'rgba(16,6,28,0.45)';
      rr(ctx, x + 4, y + 6, w, h, h * 0.5); ctx.fill();
      ctx.lineWidth = 10; ctx.strokeStyle = '#FFFFFF';
      rr(ctx, x, y, w, h, h * 0.5); ctx.stroke();
      rr(ctx, x, y, w, h, h * 0.5);
      ctx.fillStyle = bg; ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      let tx = x + w / 2;
      if (iconKind && typeof UI.icon === 'function') {
        const ir = h * 0.34, ix = x + h * 0.52;
        ctx.beginPath(); ctx.arc(ix, y + h / 2, ir * 1.12, 0, Math.PI * 2);
        ctx.fillStyle = '#3E7BFF'; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
        UI.icon(ctx, iconKind, ix, y + h / 2, ir * 0.8);
        tx = x + h * 0.95 + (w - h * 0.95 - 16) / 2;
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (sub) {
        ctx.font = `700 ${Math.round(h * 0.25)}px "Fredoka"`;
        ctx.fillStyle = '#FFE87A';
        ctx.fillText(sub, tx, y + h * 0.29);
        ctx.font = `400 ${Math.round(h * 0.45)}px "Lilita One"`;
        ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.strokeText(text, tx, y + h * 0.67);
        ctx.fillStyle = txtCol; ctx.fillText(text, tx, y + h * 0.67);
      } else {
        ctx.font = `400 ${Math.round(h * 0.52)}px "Lilita One"`;
        ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.strokeText(text, tx, y + h * 0.53);
        ctx.fillStyle = txtCol; ctx.fillText(text, tx, y + h * 0.53);
      }
      ctx.restore();
    }

    function drawComicBurst(ctx, x, y, r, text, bg0 = '#FF4D94', bg1 = '#FF1744', txtTop = '#FFF8A3', txtBot = '#FFFFFF', rot = -0.1) {
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot);
      const pts = 16;
      ctx.beginPath();
      for (let i = 0; i < pts * 2; i++) {
        const a = (i / (pts * 2)) * Math.PI * 2;
        const rad = i % 2 === 0 ? r * 1.15 : r * 0.72;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad * 0.62);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad * 0.62);
      }
      ctx.closePath();
      ctx.lineWidth = 18; ctx.strokeStyle = '#FFFFFF'; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.lineWidth = 10; ctx.strokeStyle = INK; ctx.stroke();
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, r);
      g.addColorStop(0, bg0); g.addColorStop(1, bg1);
      ctx.fillStyle = g; ctx.fill();
      drawTitle(ctx, text, 0, 3, Math.round(r * 0.44), { topC: txtTop, botC: txtBot, whiteRim: false, font: 'Lilita One' });
      ctx.restore();
    }

    function drawSpeech(ctx, x, y, w, h, text, tx, ty, col = '#D91C4A') {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + w * 0.35, y + h - 8);
      ctx.lineTo(tx, ty);
      ctx.lineTo(x + w * 0.62, y + h - 8);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      rr(ctx, x, y, w, h, 28);
      ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + w * 0.36, y + h - 10);
      ctx.lineTo(x + w * 0.61, y + h - 10);
      ctx.lineWidth = 12; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
      ctx.font = `400 ${Math.round(h * 0.46)}px "Lilita One"`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = col;
      ctx.fillText(text, x + w / 2, y + h * 0.53);
      ctx.restore();
    }

    function drawSweat(ctx, x, y, s = 1) {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      ctx.beginPath(); ctx.moveTo(0, -28); ctx.quadraticCurveTo(22, 6, 0, 26); ctx.quadraticCurveTo(-22, 6, 0, -28); ctx.closePath();
      const g = ctx.createLinearGradient(0, -26, 0, 24); g.addColorStop(0, '#D9F6FF'); g.addColorStop(1, '#31B8FF');
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-5, 2, 4, 8, -0.3, 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ctx.restore();
    }

    function drawArrow(ctx, x0, y0, x1, y1, col = '#FFE135') {
      ctx.save();
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const len = Math.hypot(x1 - x0, y1 - y0);
      ctx.translate(x0, y0); ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, -16); ctx.lineTo(len - 48, -16); ctx.lineTo(len - 54, -38);
      ctx.lineTo(len, 0);
      ctx.lineTo(len - 54, 38); ctx.lineTo(len - 48, 16); ctx.lineTo(0, 16); ctx.closePath();
      ctx.lineWidth = 18; ctx.strokeStyle = '#FFFFFF'; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = col; ctx.fill();
      ctx.restore();
    }

    function drawPoofCloud(ctx, x, y, r) {
      ctx.save(); ctx.translate(x, y);
      const blobs = [[-0.55, -0.1, 0.45], [-0.2, -0.38, 0.5], [0.28, -0.28, 0.48], [0.58, 0.02, 0.42], [0.15, 0.25, 0.46], [-0.3, 0.24, 0.44], [0, 0, 0.55]];
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = INK; ctx.lineWidth = 10;
      for (const [bx, by, br] of blobs) { ctx.beginPath(); ctx.arc(bx * r, by * r, br * r, 0, Math.PI * 2); ctx.stroke(); }
      for (const [bx, by, br] of blobs) { ctx.beginPath(); ctx.arc(bx * r, by * r, br * r, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    const out = {};

    // THUMBNAIL 1: "EVERY SNEEZE ×2 OF ME?!" (410K style)
    {
      const c = mk(), ctx = c.getContext('2d');
      drawEngineBg(ctx, { time: 'afternoon' });
      const glow = ctx.createRadialGradient(TW * 0.5, TH * 0.3, 60, TW * 0.5, TH * 0.35, TW * 0.7);
      glow.addColorStop(0, 'rgba(90,220,255,0.22)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, TW, TH);
      drawCrowd(ctx, { n: 260, mood: 'cheer', y0: 0.48, y1: 0.96, x0: -1020, x1: 1020, scale: 0.34, seed: 7 });
      drawCrowd(ctx, { n: 120, mood: 'shout', y0: 0.72, y1: 1.05, x0: -980, x1: 980, scale: 0.48, seed: 12 });
      const tg = ctx.createLinearGradient(0, 0, 0, 260);
      tg.addColorStop(0, 'rgba(18,32,96,0.52)'); tg.addColorStop(1, 'rgba(18,32,96,0)');
      ctx.fillStyle = tg; ctx.fillRect(0, 0, TW, 260);
      drawCharSticker(ctx, { id: 'pip', x: TW * 0.50, y: TH * 1.27, s: 196, pose: 'cheer', face: 'shock', hat: 'strawberry', t: 0.4, look: [0, 0] }, 12);
      drawSweat(ctx, TW * 0.60, TH * 0.52, 1.0);
      drawCharSticker(ctx, { id: 'mom', x: TW * 0.14, y: TH * 1.08, s: 144, pose: 'cheer', face: 'shock', t: 0.2, look: [0.6, -0.2] }, 9);
      drawComicBurst(ctx, TW * 0.84, TH * 0.39, 108, 'ACHOO!', '#FF72B6', '#E81D62', '#FFF699', '#FFFFFF', 0.1);
      drawPill(ctx, TW * 0.62, TH * 0.56, 445, 98, '#171C3A', '8,589,934,592', '• PLAYERS', '#FFFFFF', 'follower');
      drawTitle(ctx, 'EVERY SNEEZE', TW * 0.5, 76, 86, { topC: '#FFFFFF', botC: '#6EE2FF', rot: -0.015 });
      drawTitle(ctx, '×2 OF ME?!', TW * 0.5, 168, 120, { topC: '#FFF877', botC: '#FF8C00', rot: -0.015 });
      addVignette(ctx, 0.22);
      out.thumb_01_every_sneeze_x2 = c.toDataURL('image/jpeg', 0.94);
    }

    // THUMBNAIL 2: "FIND THE REAL ONE!" (794K hunt style)
    {
      const c = mk(), ctx = c.getContext('2d');
      drawBurstBg(ctx, '#A264FF', '#5B2BD6', '#210C59', TW * 0.5, TH * 0.58, 22);
      drawCrowd(ctx, { n: 210, mood: 'idle', y0: 0.34, y1: 1.04, x0: -980, x1: 980, scale: 0.50, seed: 21, faces: ['grin', 'happy', 'smug', 'shock'] });
      const sp = ctx.createRadialGradient(TW * 0.52, TH * 0.62, 30, TW * 0.52, TH * 0.62, 260);
      sp.addColorStop(0, 'rgba(255,235,90,0.65)'); sp.addColorStop(0.55, 'rgba(255,190,40,0.2)'); sp.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sp; ctx.fillRect(0, 0, TW, TH);
      ctx.save();
      ctx.beginPath(); ctx.arc(TW * 0.52, TH * 0.65, 165, 0, Math.PI * 2);
      ctx.lineWidth = 22; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
      ctx.lineWidth = 10; ctx.strokeStyle = '#FFD21F'; ctx.stroke();
      ctx.restore();
      drawCharSticker(ctx, { id: 'pip', x: TW * 0.52, y: TH * 1.15, s: 162, pose: 'wave', face: 'nervous', hat: 'strawberry', t: 0.1, look: [0.2, 0] }, 11);
      drawSweat(ctx, TW * 0.61, TH * 0.60, 0.92);
      drawArrow(ctx, TW * 0.19, TH * 0.51, TW * 0.40, TH * 0.50, '#FFE135');
      drawPill(ctx, 42, TH * 0.64, 340, 82, '#E61E4D', '1 IN 8 BILLION', null, '#FFFFFF');
      const tg = ctx.createLinearGradient(0, 0, 0, 235);
      tg.addColorStop(0, 'rgba(20,5,54,0.58)'); tg.addColorStop(1, 'rgba(20,5,54,0)');
      ctx.fillStyle = tg; ctx.fillRect(0, 0, TW, 235);
      drawTitle(ctx, 'FIND THE', TW * 0.5, 74, 88, { topC: '#FFFFFF', botC: '#C8E8FF', rot: -0.02 });
      drawTitle(ctx, 'REAL ONE!', TW * 0.5, 168, 128, { topC: '#FFF877', botC: '#FF5E00', rot: -0.02 });
      addVignette(ctx, 0.25);
      out.thumb_02_find_real_one = c.toDataURL('image/jpeg', 0.94);
    }

    // THUMBNAIL 3: "1 SNEEZE = ×2 COPIES?!" (1.6M action explosion)
    {
      const c = mk(), ctx = c.getContext('2d');
      drawBurstBg(ctx, '#FFF28A', '#FF8E2B', '#C81D4E', TW * 0.38, TH * 0.55, 22);
      drawPoofCloud(ctx, TW * 0.53, TH * 0.56, 175);
      const clonesOut = [
        [TW * 0.72, TH * 0.74, 86, -0.25, 'grin'],
        [TW * 0.87, TH * 0.63, 98, 0.22, 'laugh'],
        [TW * 0.64, TH * 0.94, 108, -0.15, 'shock'],
        [TW * 0.83, TH * 0.98, 118, 0.14, 'yell'],
        [TW * 0.56, TH * 0.45, 62, -0.35, 'happy'],
        [TW * 0.75, TH * 0.40, 72, 0.18, 'grin'],
      ];
      for (const [cx, cy, cs, tilt, fc] of clonesOut) {
        drawCharSticker(ctx, { id: 'pip', x: cx, y: cy, s: cs, pose: 'cheer', face: fc, tilt, t: 0.3 }, 7, true);
      }
      drawCharSticker(ctx, { id: 'mom', x: TW * 0.87, y: TH * 0.52, s: 100, pose: 'cheer', face: 'shock', tilt: -0.14, t: 0.1 }, 8);
      drawCharSticker(ctx, { id: 'pip', x: TW * 0.24, y: TH * 1.24, s: 196, pose: 'run', face: 'shock', hat: 'strawberry', tilt: 0.08, flip: false, t: 0.2 }, 12);
      drawComicBurst(ctx, TW * 0.50, TH * 0.44, 90, 'ACHOO!', '#FF5599', '#D80048', '#FFF885', '#FFFFFF', -0.12);
      drawPill(ctx, 36, TH * 0.78, 360, 82, '#1A1333', 'x2  →  x8 BILLION', null, '#FFE54C');
      drawTitle(ctx, '1 SNEEZE =', TW * 0.40, 74, 86, { topC: '#FFFFFF', botC: '#90E8FF', rot: -0.02 });
      drawTitle(ctx, '×2 COPIES?!', TW * 0.42, 168, 118, { topC: '#FFF975', botC: '#FF3D00', rot: -0.02 });
      addVignette(ctx, 0.2);
      out.thumb_03_achoo_8billion = c.toDataURL('image/jpeg', 0.94);
    }

    // THUMBNAIL 4: "MY MOM LOST ME?!" (184K family reaction + speech bubble)
    {
      const c = mk(), ctx = c.getContext('2d');
      drawEngineBg(ctx, { time: 'evening' });
      drawCrowd(ctx, { n: 180, mood: 'shout', y0: 0.56, y1: 0.98, x0: -1020, x1: 1020, scale: 0.34, seed: 33 });
      const tg = ctx.createLinearGradient(0, 0, 0, 265);
      tg.addColorStop(0, 'rgba(38,10,64,0.58)'); tg.addColorStop(1, 'rgba(38,10,64,0)');
      ctx.fillStyle = tg; ctx.fillRect(0, 0, TW, 265);
      drawCharSticker(ctx, { id: 'pip', x: TW * 0.10, y: TH * 1.07, s: 132, pose: 'cheer', face: 'yell', t: 0.2 }, 8);
      drawCharSticker(ctx, { id: 'pip', x: TW * 0.46, y: TH * 1.07, s: 132, pose: 'cheer', face: 'grin', t: 0.4 }, 8);
      drawCharSticker(ctx, { id: 'pip', x: TW * 0.275, y: TH * 1.13, s: 165, pose: 'wave', face: 'nervous', hat: 'strawberry', t: 0.1 }, 11);
      drawSweat(ctx, TW * 0.355, TH * 0.54, 0.9);
      drawCharSticker(ctx, { id: 'mom', x: TW * 0.79, y: TH * 1.16, s: 204, pose: 'cheer', face: 'shock', t: 0.2 }, 12);
      drawSpeech(ctx, TW * 0.48, TH * 0.33, 285, 86, 'WHICH ONE?!', TW * 0.68, TH * 0.53, '#E01A4F');
      drawComicBurst(ctx, TW * 0.11, TH * 0.47, 66, 'ME!', '#FF5588', '#D81159', '#FFF885', '#FFFFFF', -0.15);
      drawComicBurst(ctx, TW * 0.46, TH * 0.47, 66, 'ME!', '#3EA8FF', '#1554D9', '#FFFFFF', '#90E8FF', 0.14);
      drawTitle(ctx, 'MY MOM', TW * 0.46, 78, 90, { topC: '#FFFFFF', botC: '#FF9BD1', rot: -0.02 });
      drawTitle(ctx, 'LOST ME?!', TW * 0.48, 174, 126, { topC: '#FFF877', botC: '#FF7A00', rot: -0.02 });
      addVignette(ctx, 0.22);
      out.thumb_04_mom_lost_me = c.toDataURL('image/jpeg', 0.94);
    }

    const labels = [
      '1. EVERY SNEEZE ×2 OF ME?!  (410K style)',
      '2. FIND THE REAL ONE!  (794K hunt style)',
      '3. 1 SNEEZE = ×2 COPIES?!  (1.6M action style)',
      '4. MY MOM LOST ME?!  (184K family style)',
    ];
    return { out, labels };
  });

  for (const [k, data] of Object.entries(thumbs.out)) {
    fs.writeFileSync(path.join(OUT, k + '.jpg'), Buffer.from(data.split(',')[1], 'base64'));
    console.log('wrote', path.join(OUT, k + '.jpg'));
  }

  await p.setViewportSize({ width: 1360, height: 860 });
  const sheetData = await p.evaluate(async ({ out, labels }) => {
    const c = document.createElement('canvas'); c.width = 1360; c.height = 860;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0F0F0F'; ctx.fillRect(0, 0, 1360, 860);
    const keys = Object.keys(out);
    const loadImg = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.src = src; });
    const cw = 640, ch = 360, gap = 28, ox = 26, oy = 24;
    for (let i = 0; i < 4; i++) {
      const col = i % 2, row = Math.floor(i / 2);
      const x = ox + col * (cw + gap), y = oy + row * (ch + 62);
      const im = await loadImg(out[keys[i]]);
      ctx.save();
      ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 16); ctx.clip();
      ctx.drawImage(im, x, y, cw, ch);
      ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,0.82)';
      ctx.beginPath(); ctx.roundRect(x + cw - 66, y + ch - 34, 56, 24, 6); ctx.fill();
      ctx.font = '700 14px sans-serif'; ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('4:00', x + cw - 38, y + ch - 22);
      ctx.font = '700 18px sans-serif'; ctx.fillStyle = '#F1F1F1'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(labels[i], x + 4, y + ch + 10);
    }
    return c.toDataURL('image/jpeg', 0.92);
  }, thumbs);
  fs.writeFileSync(path.join(OUT, 'thumbnails_preview_sheet.jpg'), Buffer.from(sheetData.split(',')[1], 'base64'));
  console.log('wrote thumbnails_preview_sheet.jpg');
  await b.close();
})();
