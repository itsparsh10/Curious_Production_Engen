// V15 layout capture for the OpenCV checker (studio/tools/layout_qa.py). Run from an episode folder:
//   node layout.js [--scale .5] [--samples mid|3]      -> review/layout/raw/<shot>_<t>_<layer>.png + review/layout/frames.json
// For every shot it renders the frame once complete and once with each layer hidden (window.__HIDE, honoured by
// stage.js and sets_studio.js), plus one alpha silhouette per character. The difference between the full frame and
// a frame without layer X is exactly where X is drawn: OpenCV turns those differences into masks, boxes and overlaps.
//   layers: cast, props, caption, ui (UI panels + HUD), graphics (comic words, symbols), vfx (light effects), front (front + foreground)
//   bg = only the set (no cast, props, text, UI, VFX): used for the colour and detail checks
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  const K = +arg('--scale', '.5'), samples = arg('--samples', 'mid');
  const out = path.join(process.cwd(), 'review', 'layout', 'raw'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
  let failed = false;
  page.on('pageerror', e => { console.log('[err]', e.message); failed = true; });
  page.on('console', m => { if (m.type() === 'error') { console.log('[console.error]', m.text()); failed = true; } });
  await page.goto('file://' + process.cwd() + '/web/index.html');
  await page.evaluate(async () => { for (const f of ['400 40px "Lilita One"', '700 40px Fredoka', '900 40px Montserrat', '400 40px "Luckiest Guy"']) await document.fonts.load(f); });
  if (failed) { await browser.close(); process.exit(1); }
  const LAYERS = { full: {}, cast: { cast: true }, props: { props: true }, caption: { caption: true }, ui: { ui: true, hud: true },
    graphics: { graphics: true }, vfx: { vfx: true }, front: { front: true, fg: true },
    bg: { cast: true, props: true, caption: true, ui: true, hud: true, graphics: true, vfx: true } };
  const spans = await page.evaluate(() => SHOT_SPANS);
  const cards = await page.evaluate(() => window.STUDIO_CARDS || []);
  const frames = [];
  for (let i = 0; i < spans.length; i++) {
    const [a, b] = spans[i], ts = samples === '3' ? [a + Math.min(.12, (b - a) / 4), (a + b) / 2, b - Math.min(.1, (b - a) / 4)] : [(a + b) / 2];
    for (const t of ts) {
      const tag = `${String(i).padStart(3, '0')}_${t.toFixed(2)}`;
      const r = await page.evaluate(([t, K, LAYERS]) => {
        const f = Math.round(t * FPS), w = Math.round(W * K), h = Math.round(H * K);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
        const shots = {};
        // geometry of the full frame (what SCENE put on screen: camera, cast anchors, faces)
        window.__HIDE = null; window.__REVIEW = []; renderFrame(f); const rv = window.__REVIEW[window.__REVIEW.length - 1]; window.__REVIEW = null;
        for (const [name, hide] of Object.entries(LAYERS)) {
          window.__HIDE = Object.keys(hide).length ? hide : null; renderFrame(f);
          x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.drawImage(document.getElementById('c'), 0, 0, w, h); shots[name] = cv.toDataURL('image/png');
        }
        window.__HIDE = null;
        const cast = [];
        if (rv) {
          const cam = rv.cam, z = cam.z || 1;
          for (const c of rv.cast.filter(c => c.onSet !== false)) {
            const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; const tc = tmp.getContext('2d');
            applyCam(tc, cam, 1); if (c.id === 'button') CP.drawDog(tc, { x: c.opts.x, y: c.opts.y, s: c.opts.s, face: typeof c.opts.face === 'string' ? c.opts.face : 'happy', t: c.opts.t || 0, flip: c.opts.flip }); else CP.draw(tc, c.opts);
            x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.drawImage(tmp, 0, 0, w, h);
            const [fx, fy] = toView(cam, c.anchor.headX, c.anchor.headY);
            cast.push({ id: c.id, mask: cv.toDataURL('image/png'), face: { x: fx * K, y: fy * K, w: c.anchor.headW * z * K }, feet: toView(cam, c.anchor.x ?? c.anchor.headX, c.anchor.y ?? FLOOR).map(v => v * K) });
          }
        }
        const fx = rv ? rv.fx || {} : {};
        return { shots, cast, cam: rv ? { x: rv.cam.x, y: rv.cam.y, z: rv.cam.z, r: rv.cam.r || 0, key: rv.cam.key || 0, tilt: rv.cam.tilt || 0 } : null,
          capY: (fx.capY ?? (typeof CAPCFG !== 'undefined' ? CAPCFG.y : H * .645)) * K, capHide: !!fx.capHide, W: w, H: h };
      }, [t, K, LAYERS]);
      const rec = { shot: i, t, tag, card: cards[i] || null, cam: r.cam, capY: r.capY, capHide: r.capHide, W: r.W, H: r.H, layers: {}, cast: [] };
      for (const [n, d] of Object.entries(r.shots)) { const f = `${tag}_${n}.png`; fs.writeFileSync(path.join(out, f), Buffer.from(d.split(',')[1], 'base64')); rec.layers[n] = f; }
      for (const c of r.cast) { const f = `${tag}_char_${c.id}.png`; fs.writeFileSync(path.join(out, f), Buffer.from(c.mask.split(',')[1], 'base64')); rec.cast.push({ id: c.id, mask: f, face: c.face, feet: c.feet }); }
      frames.push(rec);
    }
    if (i % 10 === 0) process.stdout.write(`shot ${i}/${spans.length}\r`);
  }
  const words = await page.evaluate(() => (typeof WORDS !== 'undefined' ? WORDS : []).map(w => ({ w: w.w, s: w.s, e: w.e })));
  fs.writeFileSync(path.join(process.cwd(), 'review', 'layout', 'frames.json'), JSON.stringify({ scale: K, spans, frames, words }, null, 1));
  console.log(`layout: ${frames.length} frames of ${spans.length} shots -> review/layout/frames.json`);
  await browser.close();
})();
