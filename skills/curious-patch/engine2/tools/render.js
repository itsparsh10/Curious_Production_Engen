// Patch Studio renderer. Run from a reel folder (Playwright from kit/node_modules via NODE_PATH):
//   node render.js stills 1.5,3.2        -> stills/s_1.50.jpg ... (and stills/_snaps.jpg contact sheet)
//   node render.js stills shots          -> one still per shot (0.45 s in, or the middle of short shots)
//   node render.js segments 0,4,8        -> seg/shot_00.mp4 ... (one file per shot index)
//   node render.js cues                  -> audio/cues.json (sound cues + music plan for audio.py)
//   node render.js probe                 -> prints duration, shots, frame time (ms) on a few frames
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
(async () => {
  const mode = process.argv[2];
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files', `--use-gl=${process.env.GL || 'angle'}`, '--disable-gpu-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
  let failed = false;
  page.on('console', m => { if (m.type() === 'error') { console.log('[console.error]', m.text()); failed = true; } else console.log('[page]', m.text()); });
  page.on('pageerror', e => { console.log('[err]', e.message); failed = true; });
  await page.goto('file://' + process.cwd() + '/web/index.html');
  await page.evaluate(async () => { for (const f of ['900 40px Montserrat', '800 40px Montserrat', '400 40px "Luckiest Guy"', '400 40px "Lilita One"', '600 40px Fredoka', '700 40px Fredoka']) await document.fonts.load(f); });
  if (failed) { await browser.close(); process.exit(1); }
  const info = await page.evaluate(() => ({ total: window.TOTAL_FRAMES, fps: FPS, w: W, h: H, dur: DUR, spans: SHOT_SPANS }));
  const fps = info.fps;
  if (mode === 'voiceplan') {
    // v10.2: where the shots want each line (window.VOICE_AT = [[line, t], ...]) -> audio/voice_at.json
    const v = await page.evaluate(() => ({ at: window.VOICE_AT || [], dur: PICTURE_END }));
    fs.mkdirSync('audio', { recursive: true }); fs.writeFileSync('audio/voice_at.json', JSON.stringify(v));
    console.log(v.at.length, 'line placements, duration', v.dur.toFixed(2));
  } else if (mode === 'cues') {
    const c = await page.evaluate(() => ({ cues: allCues(), dur: DUR, shots: SHOT_SPANS.length, music: MUSIC_PLAN }));
    fs.mkdirSync('audio', { recursive: true });
    fs.writeFileSync('audio/cues.json', JSON.stringify(c));
    console.log(c.cues.length, 'cues, duration', c.dur.toFixed(2), 'shots', c.shots);
  } else if (mode === 'probe') {
    const ms = await page.evaluate(() => { const r = []; for (const f of [0, Math.floor(TOTAL_FRAMES / 3), Math.floor(TOTAL_FRAMES * .66), TOTAL_FRAMES - 2]) { const a = performance.now(); renderFrame(f); r.push(Math.round(performance.now() - a)); } return r; });
    console.log(JSON.stringify({ w: info.w, h: info.h, dur: info.dur, frames: info.total, shots: info.spans.length, frame_ms: ms }));
  } else if (mode === 'stills') {
    // 'shots' = one still in the middle of every shot (a keyframe contact sheet of the cut)
    const times = process.argv[3] === 'shots' ? info.spans.map(([a, b]) => +(Math.min(a + .45, (a + b) / 2)).toFixed(2)) : process.argv[3].split(',').map(Number);
    fs.mkdirSync('stills', { recursive: true });
    for (const t of times) {
      const d = await page.evaluate(f => { renderFrame(f); return grab(.9); }, Math.round(t * fps));
      fs.writeFileSync(`stills/s_${t.toFixed(2)}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    }
    const sheet = await page.evaluate(async ts => {
      const port = H > W, tw = port ? 270 : 480, th = port ? 480 : 270, cols = port ? 8 : 5, lab = 30, rows = Math.ceil(ts.length / cols);
      const c = document.createElement('canvas'); c.width = cols * tw; c.height = rows * (th + lab); const x = c.getContext('2d'); x.fillStyle = '#16161c'; x.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < ts.length; i++) { renderFrame(Math.round(ts[i] * FPS)); const cx = (i % cols) * tw, cy = Math.floor(i / cols) * (th + lab); x.drawImage(document.getElementById('c'), cx, cy + lab, tw, th); x.fillStyle = '#ffd34d'; x.font = '700 18px Fredoka'; x.textBaseline = 'middle'; x.fillText(ts[i].toFixed(2) + 's', cx + 6, cy + lab / 2); }
      return c.toDataURL('image/jpeg', .86);
    }, times);
    fs.writeFileSync('stills/_snaps.jpg', Buffer.from(sheet.split(',')[1], 'base64'));
    console.log('stills/_snaps.jpg');
  } else if (mode === 'segments') {
    const ids = process.argv[3].split(',').map(Number);
    fs.mkdirSync('seg', { recursive: true });
    for (const id of ids) {
      // Match comp.shotIndex(f / FPS) even when a boundary lies between frames.
      const firstAt = t => {
        let f = Math.floor(t*fps);
        if (f/fps<t) f++;
        return Math.min(f,info.total);
      };
      const f0 = id===0?0:firstAt(info.spans[id][0]), f1 = id === info.spans.length - 1 ? info.total : firstAt(info.spans[id][1]);
      const tmp = `seg/shot_${String(id).padStart(3, '0')}.part.mp4`, fin = tmp.replace('.part', '');
      const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', process.env.CP_ENCODER_PRESET || 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(fps), tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
      for (let f = f0; f < f1; f++) {
        const d = await page.evaluate(f => { renderFrame(f); return grab(.95); }, f);
        if (!ff.stdin.write(Buffer.from(d.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
      }
      ff.stdin.end(); const code = await new Promise(r => ff.on('close', r));
      if (code === 0) fs.renameSync(tmp, fin); else { console.log('ffmpeg failed', id); failed = true; }
      console.log('done shot', id, f1 - f0, 'frames');
    }
  }
  await browser.close();
  if (failed) process.exit(1);
})();
