// Caption intelligence QA (V11 Phase 2.5). Run from an episode folder (after compile):  node caption_qa.js
// Separate checks, measured on the engine's own frames (renderFrame + window.__REVIEW), written to audio/caption_qa.json:
//   SPOKEN_COMPLETENESS  every spoken word is on screen in a caption while it is said (>= 95 %)        FAIL below
//   SYNC                 each caption appears with its first word (<= 1 frame) and stays to its last  FAIL over 2 frames
//   NONVERBAL_LEAK       no nonverbal / creature / sfx line and no stage direction "(...)" "[...]" in a caption  FAIL
//   FACE_COVER           a caption over more than 15 % of a face box                                     FAIL
//   EMBLEM / HAND / PROP a caption over more than 25 % of a chest emblem, a hand (Dad's watch) or a prop  WARN
//   TEXT_SIZE            caption x-height at phone size (360 px wide portrait / 800 px landscape) >= 16 px  FAIL
//   CONTRAST             fill vs outline contrast ratio >= 4.5 for every caption colour                 FAIL
//   MOBILE_BAND          portrait: inside y 288-1248 and 60 px from the left edge (platform UI)         WARN
//   COVERAGE             share of the runtime with a caption (the qa.py benchmark, reported, never forced)  INFO
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + process.cwd() + '/web/index.html');
  await page.evaluate(async () => { for (const f of ['400 40px "Lilita One"', '900 40px Montserrat']) await document.fonts.load(f); });
  if (errs.length) { console.log('page errors:', errs.join('\n')); process.exit(1); }
  const R = await page.evaluate(() => {
    const look = t => { window.__REVIEW = []; renderFrame(Math.round(t * FPS)); const r = window.__REVIEW.at(-1); window.__REVIEW = null; return r; };
    const m = document.createElement('canvas').getContext('2d');
    const capBox = (c, fx) => {
      const size = CAPCFG.size; m.font = `${CAPCFG.weight} ${size}px "${CAPCFG.font}"`;
      const sp = m.measureText(' ').width, tw = c.show.reduce((a, s) => a + m.measureText(s).width, 0) + sp * (c.show.length - 1);
      const fit = Math.min(1, (W * (FORMAT === 'long' ? .7 : .88)) / tw), w = tw * fit + size * .3, h = size * fit * 1.15;
      const x = fx.capX ?? CX, y = fx.capY ?? CAPCFG.y;
      return { x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2, px: size * fit, x, y };
    };
    const ov = (a, b) => { const ix = Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)), iy = Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)); return ix * iy / Math.max(1, (b.x1 - b.x0) * (b.y1 - b.y0)); };
    const targets = r => {
      const z = r.cam.z || 1, out = [];
      const add = (x, y, rw, rh, kind) => { const [sx, sy] = toView(r.cam, x, y); out.push({ x0: sx - rw * z, x1: sx + rw * z, y0: sy - rh * z, y1: sy + rh * z, kind }); };
      for (const c of r.cast) {
        if (c.onSet === false) continue;
        const a = c.anchor; add(a.headX, a.headY, a.headW * .5, a.headW * .48, 'face ' + c.id);
        if (c.id === 'button' || !CP.metrics) continue;
        const g = CP.metrics(c.id, c.opts.s || S0), L = CP.CAST[c.id];
        if (L && L.emblem) add(a.headX + (L.top === 'jacket' ? -g.tW * .25 : 0), a.y + g.tY + g.tH * .4, g.u * .26, g.u * .26, 'emblem ' + c.id);
        for (const k of ['L', 'R']) if (c.hands && c.hands[k]) add(c.hands[k].p[0], c.hands[k].p[1], g.u * .22, g.u * .22, (c.id === 'dad' ? 'watch hand ' : 'hand ') + c.id);
      }
      for (const p of r.props || []) if (p.s && !p.s.gone && p.s.x !== undefined) add(p.s.x, p.s.y - p.w * .4, p.w * .5, p.w * .45, 'prop ' + p.id);
      return out;
    };
    const ev = typeof LINE_EVENTS !== 'undefined' ? Object.fromEntries(LINE_EVENTS.map(e => [e.i, e])) : {};
    const nonSpeechLine = i => ev[i] && !['speech', 'narration'].includes(ev[i].kind);
    const rows = [], leaks = [], sync = [];
    for (const c of CHUNKS) {
      const words = c.words;
      if (words.some(w => w.nocap || nonSpeechLine(w.line)) && !words.every(w => ev[w.line] && ev[w.line].caption)) leaks.push({ t: +c.s.toFixed(2), text: c.text, why: 'nonverbal line in a spoken caption' });
      if (/^[\(\[]|[\)\]]$|[\(\[][^\)\]]*[\)\]]/.test(c.text.trim())) leaks.push({ t: +c.s.toFixed(2), text: c.text, why: 'stage direction text' });
      const d0 = Math.abs(c.s - words[0].s) * FPS, d1 = Math.max(0, words.at(-1).e - c.e) * FPS;
      if (d0 > 2 || d1 > 2) sync.push({ t: +c.s.toFixed(2), text: c.text, start_frames: +d0.toFixed(1), end_short_frames: +d1.toFixed(1) });
      for (const t of [c.s + Math.min(.08, (c.e - c.s) / 3), (c.s + c.e) / 2]) {
        const r = look(t); if (!r) continue;
        const hidden = !!(r.fx.capHide || EP.captions === false);
        const box = capBox(c, r.fx), hits = [];
        for (const b of targets(r)) { const k = ov(box, b); if (k > .01) hits.push([b.kind, +k.toFixed(2)]); }
        rows.push({ t: +t.toFixed(2), text: c.text, hidden, box: [box.x0, box.y0, box.x1, box.y1].map(v => Math.round(v)), px: Math.round(box.px), hits, col: c.col });
      }
    }
    // spoken completeness: each spoken word at its own time is inside a visible caption
    let spoken = 0, shown = 0; const missed = [];
    for (const w of _WORDS) {
      if (w.nocap || nonSpeechLine(w.line)) continue;
      spoken++;
      const tt = w.s + Math.min(.05, (w.e - w.s) / 2), c = CHUNKS.find(c => tt >= c.s && tt < c.e && c.words.includes(w));
      let vis = false;
      if (c) { const r = look(tt); vis = !!r && !(r.fx.capHide || EP.captions === false); }
      if (vis) shown++; else if (missed.length < 12) missed.push({ t: +w.s.toFixed(2), w: w.w });
    }
    const dur = typeof PICTURE_END !== 'undefined' ? PICTURE_END : DUR;
    let cov = 0; for (const c of CHUNKS) cov += Math.max(0, Math.min(c.e, dur) - c.s);
    return { format: FORMAT, W, H, rows, leaks, sync, spoken, shown, missed, coverage: cov / dur, cols: [...new Set(CHUNKS.map(c => c.col || '#FFFFFF'))], captionsOff: EP.captions === false };
  });
  await browser.close();
  const lum = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const contrast = c => (Math.max(lum(c), lum('#1A1020')) + .05) / (Math.min(lum(c), lum('#1A1020')) + .05);
  const vis = R.rows.filter(r => !r.hidden), phone = R.format === 'long' ? 800 / R.W : 360 / R.W;
  const face = vis.filter(r => r.hits.some(([k, v]) => k.startsWith('face') && v > .15));
  const kind = p => vis.filter(r => r.hits.some(([k, v]) => k.startsWith(p) && v > .25));
  const small = vis.filter(r => r.px * .55 * phone < 16);
  const band = R.format === 'short' ? vis.filter(r => r.box[1] < 288 || r.box[3] > 1248 + 60 || r.box[0] < 60) : [];
  const comp = R.spoken ? R.shown / R.spoken : 1;
  const C = {
    SPOKEN_COMPLETENESS: { status: R.captionsOff ? 'NOT_APPLICABLE' : comp >= .95 ? 'PASS' : 'FAIL', value: +comp.toFixed(3), detail: `${R.shown} of ${R.spoken} spoken words visible in a caption while said`, examples: R.missed },
    SYNC: { status: R.sync.length ? 'FAIL' : 'PASS', value: R.sync.length, detail: `${R.sync.length} captions more than 2 frames off their words`, examples: R.sync.slice(0, 8) },
    NONVERBAL_LEAK: { status: R.leaks.length ? 'FAIL' : 'PASS', value: R.leaks.length, detail: `${R.leaks.length} captions show a nonverbal line or a stage direction`, examples: R.leaks.slice(0, 8) },
    FACE_COVER: { status: face.length ? 'FAIL' : 'PASS', value: face.length, detail: `${face.length} of ${vis.length} caption samples cover > 15 % of a face`, examples: face.slice(0, 6) },
    EMBLEM_COVER: { status: kind('emblem').length ? 'WARN' : 'PASS', value: kind('emblem').length, detail: `${kind('emblem').length} samples cover > 25 % of a chest emblem`, examples: kind('emblem').slice(0, 6) },
    HAND_COVER: { status: kind('hand').length + kind('watch').length ? 'WARN' : 'PASS', value: kind('hand').length + kind('watch').length, detail: `${kind('watch').length} samples over Dad's watch hand, ${kind('hand').length} over other hands`, examples: [...kind('watch'), ...kind('hand')].slice(0, 6) },
    PROP_COVER: { status: kind('prop').length ? 'WARN' : 'PASS', value: kind('prop').length, detail: `${kind('prop').length} samples cover > 25 % of a prop`, examples: kind('prop').slice(0, 6) },
    TEXT_SIZE: { status: small.length ? 'FAIL' : 'PASS', value: Math.min(...vis.map(r => Math.round(r.px * .55 * phone))), detail: `smallest caption x-height at phone size: ${Math.min(...vis.map(r => r.px * .55 * phone)).toFixed(1)} px (>= 16)` },
    CONTRAST: { status: R.cols.every(c => contrast(c) >= 4.5) ? 'PASS' : 'FAIL', value: +Math.min(...R.cols.map(contrast)).toFixed(2), detail: `lowest fill / outline contrast ${Math.min(...R.cols.map(contrast)).toFixed(2)}:1 over ${R.cols.length} colours` },
    MOBILE_BAND: { status: band.length ? 'WARN' : 'PASS', value: band.length, detail: R.format === 'short' ? `${band.length} samples outside the portrait UI-safe band (y 288-1248, 60 px left)` : 'landscape: not applicable', examples: band.slice(0, 6) },
    COVERAGE: { status: 'INFO', value: +R.coverage.toFixed(3), detail: `captions on ${(100 * R.coverage).toFixed(1)} % of the runtime (qa.py benchmark; never raised with filler)` },
  };
  const status = Object.values(C).some(c => c.status === 'FAIL') ? 'FAIL' : 'PASS';
  fs.mkdirSync('audio', { recursive: true });
  fs.writeFileSync('audio/caption_qa.json', JSON.stringify({ status, format: R.format, checks: C, samples: R.rows.length }, null, 1));
  for (const [k, v] of Object.entries(C)) console.log(`${k.padEnd(20)} ${v.status.padEnd(15)} ${v.detail}`);
  console.log(`caption QA: ${status}`);
  process.exit(status === 'PASS' ? 0 : 1);
})();
