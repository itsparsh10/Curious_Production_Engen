// V16 acting trace: what every character does on every frame, read from the engine itself (not from pixels).
// Run from an episode folder:  node trace16.js [--every 1] [--out review/v16/trace.json]
// Per frame and character: root x/y, lean, squash, head tilt / turn / nod, eye look, face, mouth, arm angles,
// world feet (planted or not), hands, whether a prop is held, and the face position on screen. Per frame: the
// camera (x, y, zoom, roll, keystone). studio/tools/acting_qa.py turns this into the acting and physics report.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : d; };
  const every = +arg('--every', '1'), out = path.resolve(arg('--out', 'review/v16/trace.json'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
  page.on('pageerror', e => console.log('[err]', e.message));
  await page.goto('file://' + process.cwd() + '/web/index.html');
  await page.evaluate(async () => { for (const f of ['400 40px "Lilita One"', '700 40px Fredoka']) await document.fonts.load(f); });
  const meta = await page.evaluate(() => ({ total: TOTAL_FRAMES, fps: FPS, W, H, spans: SHOT_SPANS, cards: (window.STUDIO_CARDS || []).map(c => ({ id: c.id, template: c.template, place: c.place })) }));
  const frames = [];
  const B = 60;
  for (let f0 = 0; f0 < meta.total; f0 += B * every) {
    const chunk = await page.evaluate(([f0, n, every]) => {
      const r6 = v => Math.round(v * 1e4) / 1e4, r1 = v => Math.round(v * 10) / 10, out = [];
      for (let f = f0; f < Math.min(TOTAL_FRAMES, f0 + n * every); f += every) {
        window.__REVIEW = []; renderFrame(f); const rv = window.__REVIEW[window.__REVIEW.length - 1]; window.__REVIEW = null;
        if (!rv) { out.push({ f }); continue; }
        const cam = rv.cam, z = cam.z || 1;
        out.push({ f, cam: { x: r1(cam.x), y: r1(cam.y), z: r6(z), r: r6(cam.r || 0), key: r6(cam.key || 0) }, cast: rv.cast.filter(c => c.onSet !== false).map(c => {
          const o = c.opts, P = o.pose || {}, h = c.hands || {}, [fx, fy] = toView(cam, c.anchor.headX, c.anchor.headY);
          const feet = h.feet ? ['l', 'r'].map(k => h.feet[k] ? [r1(h.feet[k].x), r1(h.feet[k].y), h.feet[k].plant ? 1 : 0] : null) : null;
          return { id: c.id, x: r1(o.x), y: r1(o.y), lean: r6(o.lean || 0), sq: r6(o.squash || 0), tilt: r6(o.headTilt || 0), turn: r6(o.headTurn || 0), nod: r6(o.headNod || 0),
            look: o.look ? [r6(o.look[0]), r6(o.look[1])] : [0, 0], face: typeof o.face === 'string' ? o.face : 'x:' + JSON.stringify(o.face).length, mouth: String(o.mouth || ''),
            arms: [r6(P.aL || 0), r6(P.aR || 0), r6(P.qL || 0), r6(P.qR || 0)], flip: o.flip ? 1 : 0, hold: o.hold ? 1 : 0, bodyTilt: r6(o.tilt || 0),
            hands: ['L', 'R'].map(k => h[k] ? [r1(h[k].p[0]), r1(h[k].p[1])] : null), feet, fs: [r1(fx), r1(fy), r1(c.anchor.headW * z)] };
        }) });
      }
      return out;
    }, [f0, B, every]);
    frames.push(...chunk);
    process.stdout.write(`trace ${Math.min(meta.total, f0 + B * every)}/${meta.total}\r`);
  }
  fs.writeFileSync(out, JSON.stringify(Object.assign(meta, { every, frames })));
  console.log(`\ntrace: ${frames.length} frames -> ${out}`);
  await browser.close();
})();
