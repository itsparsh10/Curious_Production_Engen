// Per-frame physical trace of an episode (Playwright). Run from a reel / suite folder:
//   node trace.js <out.json> [--from s] [--to s] [--det N]
// For every frame: each actor's root, world feet (x, y, plant, slip), hand hold points and angles, face, mouth,
// look, head anchor, squash; every prop's state / position / rotation / contact times; the camera; the gaze log.
// --det N: render N sample frames forward and backward and compare pixel hashes (RENDER_DETERMINISM).
const { chromium } = require('playwright');
const fs = require('fs');
const crypto = require('crypto');
(async () => {
  const args = process.argv.slice(2), out = args[0];
  const opt = k => { const i = args.indexOf(k); return i >= 0 ? +args[i + 1] : undefined; };
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files', `--use-gl=${process.env.GL || 'angle'}`, '--disable-gpu-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
  let failed = 0;
  page.on('pageerror', e => { console.log('[err]', e.message); failed++; });
  page.on('console', m => { if (m.type() === 'error') { console.log('[console.error]', m.text()); failed++; } });
  await page.goto('file://' + process.cwd() + '/web/index.html');
  await page.evaluate(async () => { for (const f of ['600 40px Fredoka', '400 40px "Lilita One"', '900 40px Montserrat', '400 40px "Luckiest Guy"']) await document.fonts.load(f); });
  const meta = await page.evaluate(() => ({ fps: FPS, w: W, h: H, U, floor: FLOOR, dur: DUR, cues: typeof allCues === 'function' ? allCues() : [], frames: TOTAL_FRAMES, spans: SHOT_SPANS, format: FORMAT, suite: window.SUITE || null,
    metrics: Object.fromEntries(['pip', 'mom', 'dad', 'mina'].map(id => { const g = CP.metrics(id, S0); return [id, { legW: g.tW / 2, legH: g.legH, armW: g.armW, handH: g.handH, totalH: g.totalH, u: g.u, hh: g.hh, hY: g.hY }]; })) }));
  const f0 = Math.round((opt('--from') ?? 0) * meta.fps), f1 = Math.min(meta.frames - 1, Math.round((opt('--to') ?? meta.dur) * meta.fps));
  const frames = await page.evaluate(([a, b]) => {
    const r = [], R2 = v => Math.round(v * 100) / 100;
    for (let f = a; f <= b; f++) {
      window.__REVIEW = []; window.__GAZE = [];
      renderFrame(f);
      const rec = window.__REVIEW[window.__REVIEW.length - 1], gz = window.__GAZE; window.__REVIEW = null; window.__GAZE = null;
      if (!rec) { r.push({ f }); continue; }
      r.push({ f, lt: R2(rec.lt), cam: { x: R2(rec.cam.x), y: R2(rec.cam.y), z: R2(rec.cam.z || 1), i: rec.intent || rec.cam._intent || null },
        cast: rec.cast.map(c => ({ id: c.id, onSet:c.onSet!==false, x: R2(c.opts.x), y: R2(c.opts.y), flip: c.flip, face: typeof c.face === 'string' ? c.face : 'custom', mouth: c.mouth || null,
          look: c.look ? c.look.map(R2) : null, headTurn: R2(c.headTurn || 0), squash: R2(c.squash || 0), lean: R2(c.lean || 0), drop: R2(c.hands.drop || 0),
          front: !!(c.opts.pose && c.opts.pose.front), overHead: !!(c.opts.pose && c.opts.pose.overHead),
          head: { x: R2(c.anchor.headX), y: R2(c.anchor.headY), w: R2(c.anchor.headW) },
          feet: c.hands.feet ? Object.fromEntries(Object.entries(c.hands.feet).map(([k, v]) => [k, { x: R2(v.x), y: R2(v.y), miss: R2(v.miss || 0), sole: R2(v.sole ?? v.y), ty: v.ty == null ? null : R2(v.ty), plant: v.plant, slip: v.slip }])) : null,
          hands: Object.fromEntries(['L', 'R'].filter(k => c.hands[k]).map(k => [k, { x: R2(c.hands[k].p[0]), y: R2(c.hands[k].p[1]), a: R2(c.hands[k].a) }])),
          faces: c.faces, speaks: c.speaks, events: c.events })),
        props: rec.props.map(p => ({ id: p.id, w: p.w, state: p.s ? p.s.state : null, x: p.s ? R2(p.s.x) : null, y: p.s ? R2(p.s.y) : null, rot: p.s ? R2(p.s.rot || 0) : null, into: p.s ? p.s.into || null : null, times: p.times, grip: p.grip, open: p.open })),
        gaze: (gz || []).map(g => ({ id: g.id, t0: R2(g.t0), ek: R2(g.ek), hk: R2(g.hk) })) });
    }
    return r;
  }, [f0, f1]);
  let det = null;
  const N = opt('--det');
  if (N) {
    const pick = [...Array(N)].map((_, i) => Math.round(f0 + (f1 - f0) * (i + .5) / N));
    // raw pixels (not JPEG): pass 1 forward keeps each frame; pass 2 backward compares pixel by pixel
    const px = async (f, mode) => page.evaluate(([f, mode]) => {
      renderFrame(f); const c = document.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      window.__det = window.__det || {};
      let h = 2166136261; for (let i = 0; i < d.length; i += 7) { h ^= d[i]; h = Math.imul(h, 16777619) >>> 0; }
      if (mode === 'keep') { window.__det[f] = new Uint8ClampedArray(d); return { h }; }
      const a = window.__det[f]; let n = 0, mx = 0; for (let i = 0; i < d.length; i++) { const e = Math.abs(d[i] - a[i]); if (e) { n++; if (e > mx) mx = e; } }
      return { h, n, mx, total: d.length };
    }, [f, mode]);
    const fwd = []; for (const f of pick) fwd.push((await px(f, 'keep')).h);
    const cmp = []; for (const f of pick.slice().reverse()) cmp.unshift(await px(f, 'cmp'));
    det = { frames: pick, forward: fwd, backward: cmp.map(c => c.h), diffs: cmp.map(c => ({ channels_differing: c.n, max_abs: c.mx, share: +(c.n / c.total).toExponential(2) })), same: cmp.every(c => c.n === 0) };
  }
  fs.writeFileSync(out, JSON.stringify({ meta, frames, det, errors: failed }));
  console.log(`trace: ${frames.length} frames -> ${out}${det ? `  determinism ${det.same ? 'OK' : 'MISMATCH'}` : ''}  errors ${failed}`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
