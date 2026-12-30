// V16 frame renderer (frames16.js; frames.js is the older range tool): every frame as numbered images, no video, no sound. From the episode folder:
//   node frames16.js <outdir> [--fmt png|jpg] [--q 0.95] [--scale 1] [--workers 4] [--from 0] [--to N] [--every 1]
// Writes <outdir>/f_000000.<fmt> ... (frame number = time x FPS) and <outdir>/frames.json (fps, size, spans, cards).
// Workers split the frame range in interleaved blocks; every frame is a pure function of its time, so order is free.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : d; };
const out = path.resolve(A[0] || 'frames'), fmt = arg('--fmt', 'png'), q = +arg('--q', '.95'), scale = +arg('--scale', '1');
const workers = +arg('--workers', '4'), every = +arg('--every', '1'), part = arg('--part', null);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files', `--use-gl=${process.env.GL || 'angle'}`, '--disable-gpu-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
  let failed = false;
  page.on('pageerror', e => { console.log('[err]', e.message); failed = true; });
  page.on('console', m => { if (m.type() === 'error') { console.log('[console.error]', m.text()); failed = true; } });
  await page.goto('file://' + process.cwd() + '/web/index.html');
  await page.evaluate(async () => { for (const f of ['900 40px Montserrat', '800 40px Montserrat', '400 40px "Luckiest Guy"', '400 40px "Lilita One"', '600 40px Fredoka', '700 40px Fredoka']) await document.fonts.load(f); });
  if (failed) { await browser.close(); process.exit(1); }
  const info = await page.evaluate(() => ({ total: TOTAL_FRAMES, fps: FPS, w: W, h: H, spans: SHOT_SPANS, cards: (window.STUDIO_CARDS || []).map(c => c.id) }));
  const f0 = +arg('--from', '0'), f1 = Math.min(+arg('--to', String(info.total)), info.total);
  if (part === null) {
    fs.writeFileSync(path.join(out, 'frames.json'), JSON.stringify(Object.assign({ fmt, scale, from: f0, to: f1, every, name: 'f_%06d.' + fmt }, info), null, 1));
    await browser.close();
    const t0 = Date.now(), kids = [];
    for (let w = 0; w < workers; w++) kids.push(new Promise((res, rej) => {
      const k = spawn(process.execPath, [__filename, ...A, '--part', `${w}/${workers}`], { stdio: ['ignore', 'inherit', 'inherit'], env: process.env });
      k.on('exit', c => c ? rej(new Error('worker ' + w + ' failed')) : res());
    }));
    try { await Promise.all(kids); } catch (e) { console.log(e.message); process.exit(1); }
    const n = fs.readdirSync(out).filter(f => f.startsWith('f_')).length;
    console.log(`frames: ${n} ${fmt} frames ${info.w * scale}x${info.h * scale} @ ${info.fps} fps in ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${out}`);
    return;
  }
  const [wi, wn] = part.split('/').map(Number), B = 30;
  const cv = scale !== 1 ? await page.evaluate(s => { const c = document.createElement('canvas'); c.width = Math.round(W * s); c.height = Math.round(H * s); window.__SC = c; return true; }, scale) : false;
  for (let b = f0 + wi * B * every; b < f1; b += wn * B * every) {
    for (let f = b; f < Math.min(f1, b + B * every); f += every) {
      const name = path.join(out, `f_${String(f).padStart(6, '0')}.${fmt}`);
      if (fs.existsSync(name) && process.env.RESUME) continue;
      const d = await page.evaluate(([f, fmt, q, sc]) => {
        renderFrame(f); let c = document.getElementById('c');
        if (sc) { const x = window.__SC.getContext('2d'); x.drawImage(c, 0, 0, window.__SC.width, window.__SC.height); c = window.__SC; }
        return c.toDataURL(fmt === 'png' ? 'image/png' : 'image/jpeg', q);
      }, [f, fmt, q, cv]);
      fs.writeFileSync(name, Buffer.from(d.split(',')[1], 'base64'));
    }
  }
  await browser.close();
})();
